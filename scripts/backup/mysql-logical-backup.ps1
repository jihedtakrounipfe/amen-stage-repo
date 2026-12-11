<#
.SYNOPSIS
  Template dry-run : backup logique MySQL engineering (mysqldump).

.DESCRIPTION
  Par défaut : DRY-RUN uniquement. N'exécute AUCUNE commande contre MySQL.
  Destination par défaut : hors volume Docker MySQL
    C:\LabBackups\tradingcampany-engineering\mysql
  (surcharge : -OutputDir ou $env:BACKUP_DEST_ROOT\mysql).

  Refuse les chemins qui ressemblent au mountpoint du volume Docker
  tradingcampany-engineering_engineering_mysql_data.

  Pour une exécution réelle (désactivée tant que non autorisée) :
    - BACKUP_EXECUTE=1
    - -IUnderstandRisk
    - cible dans l'allowlist (127.0.0.1:3307 / fyp_engineering)

  Ne recrée / ne redémarre aucun conteneur.
  Ne lit pas .env.docker pour afficher des secrets.

.EXAMPLE
  powershell ./scripts/backup/mysql-logical-backup.ps1
  powershell ./scripts/backup/mysql-logical-backup.ps1 -DryRun
  powershell ./scripts/backup/mysql-logical-backup.ps1 -DryRun -OutputDir D:\LabBackups\tradingcampany-engineering\mysql
#>
[CmdletBinding()]
param(
  [string]$HostAddress = "127.0.0.1",
  [int]$Port = 3307,
  [string]$Database = "fyp_engineering",
  [string]$ComposeProject = "tradingcampany-engineering",
  [string]$ComposeService = "mysql",
  [string]$OutputDir = "",
  [switch]$DryRun,
  [switch]$IUnderstandRisk
)

$ErrorActionPreference = "Stop"

# Allowlist engineering only — :3308 (HTTP tmpfs) intentionally excluded.
$Allowlist = @(
  @{ Host = "127.0.0.1"; Port = 3307; Database = "fyp_engineering" }
)

# SPOF volume — never write artefacts here.
$ForbiddenVolumeMarkers = @(
  "tradingcampany-engineering_engineering_mysql_data",
  "\docker\volumes\tradingcampany-engineering_engineering_mysql_data",
  "/var/lib/docker/volumes/tradingcampany-engineering_engineering_mysql_data",
  "/var/lib/mysql"
)

$DefaultResilientRoot = "C:\LabBackups\tradingcampany-engineering"
$DefaultResilientMysql = Join-Path $DefaultResilientRoot "mysql"

function Test-AllowlistedTarget {
  param($H, $P, $D)
  foreach ($entry in $Allowlist) {
    if ($entry.Host -eq $H -and $entry.Port -eq $P -and $entry.Database -eq $D) {
      return $true
    }
  }
  return $false
}

function Test-ForbiddenDockerVolumePath {
  param([string]$Path)
  if ([string]::IsNullOrWhiteSpace($Path)) { return $false }
  $norm = $Path.Replace('/', '\').ToLowerInvariant()
  foreach ($marker in $ForbiddenVolumeMarkers) {
    $m = $marker.Replace('/', '\').ToLowerInvariant()
    if ($norm.Contains($m)) { return $true }
  }
  return $false
}

function Get-DestinationClass {
  param([string]$Path)
  if (Test-ForbiddenDockerVolumePath -Path $Path) {
    return "FORBIDDEN_DOCKER_VOLUME"
  }
  $full = $Path
  try { $full = [System.IO.Path]::GetFullPath($Path) } catch { }
  $repoGuess = (Resolve-Path (Join-Path $PSScriptRoot "..\..")).Path
  if ($full.StartsWith($repoGuess, [System.StringComparison]::OrdinalIgnoreCase)) {
    return "OFF_VOLUME_BUT_SAME_WORKSPACE"
  }
  if ($full.StartsWith("C:\LabBackups\", [System.StringComparison]::OrdinalIgnoreCase) -or
      $full.StartsWith("D:\LabBackups\", [System.StringComparison]::OrdinalIgnoreCase)) {
    return "RESILIENT_HOST_PATH"
  }
  return "OFF_VOLUME_CUSTOM"
}

if (-not $OutputDir) {
  if ($env:BACKUP_DEST_ROOT) {
    $OutputDir = Join-Path $env:BACKUP_DEST_ROOT "mysql"
  } else {
    $OutputDir = $DefaultResilientMysql
  }
}

$stamp = Get-Date -Format "yyyyMMdd_HHmmss"
$outFile = Join-Path $OutputDir ("{0}_{1}.sql.zst.age" -f $Database, $stamp)
$shaFile = "$outFile.sha256"
$destClass = Get-DestinationClass -Path $OutputDir

Write-Host "=== mysql-logical-backup (engineering) ==="
Write-Host "Target : ${HostAddress}:${Port}/${Database}"
Write-Host "Compose: project=$ComposeProject service=$ComposeService"
Write-Host "SPOF   : volume Docker tradingcampany-engineering_engineering_mysql_data (/var/lib/mysql)"
Write-Host "Output : $outFile"
Write-Host "DestClass: $destClass"
Write-Host "Doc    : docs/ir/11-backup-resilience-destination.md"

if (-not (Test-AllowlistedTarget -H $HostAddress -P $Port -D $Database)) {
  Write-Host "ERROR: REFUS: cible hors allowlist. Autorisé: 127.0.0.1:3307/fyp_engineering uniquement. (3308 HTTP tmpfs exclu)" -ForegroundColor Red
  exit 2
}

if (Test-ForbiddenDockerVolumePath -Path $OutputDir) {
  Write-Host "ERROR: REFUS: OutputDir pointe vers le volume Docker MySQL (SPOF). Utiliser C:\LabBackups\tradingcampany-engineering\mysql ou un lecteur séparé." -ForegroundColor Red
  exit 2
}

$execute = ($env:BACKUP_EXECUTE -eq "1")
$forceDry = $DryRun -or (-not $execute) -or (-not $IUnderstandRisk)

# Planned commands — never printed with passwords.
$planned = @(
  "# 0) Destination résiliente hors volume engineering_mysql_data",
  "#    primary: $DefaultResilientMysql",
  "#    secondary: D:\LabBackups\tradingcampany-engineering\mysql (si dispo)",
  "# 1) Ensure output dir exists (host filesystem only — NOT docker volume)",
  "New-Item -ItemType Directory -Force -Path '$OutputDir'",
  "# 2) mysqldump via compose exec (credentials from container env — not echoed)",
  "docker compose -p $ComposeProject exec -T $ComposeService mysqldump --single-transaction --routines --triggers --events --hex-blob --default-character-set=utf8mb4 -u `$env:MYSQL_USER $Database",
  "# 3) Pipe -> zstd -> age encrypt -> $outFile",
  "# 4) Get-FileHash -Algorithm SHA256 -> $shaFile",
  "# 5) NEVER commit output; keep keys outside git (ex. C:\LabBackups\keys\)",
  "# 6) Optional later: copy ciphertext to object storage lab"
)

Write-Host "`n--- Plan (documentation) ---"
$planned | ForEach-Object { Write-Host $_ }

if ($forceDry) {
  Write-Host "`n[DRY-RUN] Aucune action DB. Raisons possibles:"
  if ($DryRun) { Write-Host "  - switch -DryRun" }
  if (-not $execute) { Write-Host "  - BACKUP_EXECUTE != 1 (défaut sûr)" }
  if (-not $IUnderstandRisk) { Write-Host "  - -IUnderstandRisk manquant" }
  Write-Host "Pour exécuter un jour (après autorisation): `$env:BACKUP_EXECUTE='1'; powershell ... -IUnderstandRisk"
  Write-Host "Stage 8: ne pas activer sans ordre explicite."
  Write-Host "EXIT_CODE_CONTRACT: 0=dry-run OK; 2=refus allowlist/path; 3=exec réelle non implémentée"
  exit 0
}

# Real execution path — still blocked by design until explicitly maintained.
Write-Host @"
REFUS DÉFINITIF DANS CE TEMPLATE:
L'exécution réelle est volontairement non implémentée dans Stage 8
(documentation / dry-run seulement). Même avec BACKUP_EXECUTE=1,
ce script refuse d'appeler mysqldump contre la base.
Demander une évolution autorisée pour brancher le pipeline réel.
"@
exit 3
