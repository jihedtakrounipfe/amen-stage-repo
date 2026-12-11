<#
.SYNOPSIS
  Affiche un plan de restore MySQL engineering. Aucune écriture DB par défaut.

.DESCRIPTION
  Dry-run par défaut. Refuse toute cible hors allowlist.
  L’import réel n’est PAS implémenté dans ce template Stage 8, même avec
  BACKUP_EXECUTE=1 — documentation + garde-fous uniquement.

  Artefacts attendus hors volume Docker :
    C:\LabBackups\tradingcampany-engineering\mysql\*.sql.zst.age
  Voir docs/ir/11-backup-resilience-destination.md

.EXAMPLE
  powershell ./scripts/backup/restore-preview.ps1 -DryRun
  powershell ./scripts/backup/restore-preview.ps1 -TargetPort 3307 -BackupPath C:\LabBackups\tradingcampany-engineering\mysql\dump.sql.zst.age
#>
[CmdletBinding()]
param(
  [string]$HostAddress = "127.0.0.1",
  [int]$TargetPort = 3307,
  [string]$Database = "fyp_engineering",
  [ValidateSet("engineering-live", "restore-test-disposable")]
  [string]$TargetProfile = "engineering-live",
  [string]$BackupPath = "C:\LabBackups\tradingcampany-engineering\mysql\<artefact>.sql.zst.age",
  [switch]$DryRun,
  [switch]$IUnderstandRisk
)

$ErrorActionPreference = "Stop"

$ForbiddenPorts = @(3308) # HTTP tmpfs MySQL — never restore target
$AllowPortsLive = @(3307)
# Placeholder for a future disposable restore-test port (not provisioned in Stage 8).
$AllowPortsDisposable = @(3317)

$ForbiddenVolumeMarkers = @(
  "tradingcampany-engineering_engineering_mysql_data",
  "\docker\volumes\tradingcampany-engineering_engineering_mysql_data",
  "/var/lib/docker/volumes/tradingcampany-engineering_engineering_mysql_data"
)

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

Write-Host "=== restore-preview (engineering) ==="
Write-Host "Profile : $TargetProfile"
Write-Host "Target  : ${HostAddress}:${TargetPort}/${Database}"
Write-Host "Artefact: $BackupPath"
Write-Host "SPOF src: ne jamais lire un dump depuis le volume live engineering_mysql_data"
Write-Host "Doc     : docs/ir/11-backup-resilience-destination.md"

if ($ForbiddenPorts -contains $TargetPort) {
  Write-Host "ERROR: REFUS: port $TargetPort interdit (MySQL HTTP tmpfs / non métier)." -ForegroundColor Red
  exit 2
}

if (Test-ForbiddenDockerVolumePath -Path $BackupPath) {
  Write-Host "ERROR: REFUS: BackupPath sous volume Docker MySQL (SPOF)." -ForegroundColor Red
  exit 2
}

$allowed = $false
if ($TargetProfile -eq "engineering-live" -and $AllowPortsLive -contains $TargetPort -and $Database -eq "fyp_engineering" -and $HostAddress -eq "127.0.0.1") {
  $allowed = $true
}
if ($TargetProfile -eq "restore-test-disposable" -and $AllowPortsDisposable -contains $TargetPort -and $HostAddress -eq "127.0.0.1") {
  $allowed = $true
  Write-Warning "Profil restore-test: stack jetable NON créée dans Stage 8 — plan documentaire seulement."
}

if (-not $allowed) {
  Write-Host "ERROR: REFUS: cible hors allowlist pour le profil $TargetProfile." -ForegroundColor Red
  exit 2
}

$plan = @(
  "A. Compléter docs/ir/templates/backup-integrity-checklist.md sur l’artefact (hors volume Docker)",
  "B. Si engineering-live: dump pré-restore vers C:\LabBackups\... + stop app (autorisation — non exécuté ici)",
  "C. Déchiffrer artefact vers fichier temp ACL restreint (hors volume MySQL)",
  "D. mysql client import vers ${HostAddress}:${TargetPort}/${Database} (NON exécuté par ce script)",
  "E. Smoke: SELECT 1, /api/health, parcours Prisma",
  "F. Effacer le SQL clair temporaire",
  "G. Si disposable (port 3317): détruire volume/stack jetable après compte-rendu",
  "H. DIFFÉRÉ Stage 8: provisionner compose restore-test (projet/volume/port distincts)"
)

Write-Host "`n--- Plan restore ---"
$plan | ForEach-Object { Write-Host $_ }

$execute = ($env:BACKUP_EXECUTE -eq "1")
$forceDry = $DryRun -or (-not $execute) -or (-not $IUnderstandRisk)

if ($forceDry) {
  Write-Host "`n[DRY-RUN] Aucun restore. Aucun conteneur modifié."
  if (-not $execute) { Write-Host "  - BACKUP_EXECUTE != 1" }
  if (-not $IUnderstandRisk) { Write-Host "  - -IUnderstandRisk manquant" }
  Write-Host "EXIT_CODE_CONTRACT: 0=dry-run OK; 2=refus allowlist/path/port; 3=exec réelle non implémentée"
  exit 0
}

Write-Host @"
REFUS DÉFINITIF DANS CE TEMPLATE:
Même avec BACKUP_EXECUTE=1, l’import mysql n’est pas implémenté (Stage 8 = documenter seulement).
"@
exit 3
