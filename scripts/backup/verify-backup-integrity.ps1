<#
.SYNOPSIS
  Vérifie l’intégrité d’un artefact de backup (fichier + SHA-256). Aucune écriture DB.

.DESCRIPTION
  Mode lecture locale uniquement. Ne se connecte pas à MySQL.
  -DryRun : n’exige pas que le fichier existe (affiche la procédure).
  Sans -DryRun : vérifie un fichier fourni via -BackupPath (toujours sans toucher la DB).

  Rappels destination résiliente : docs/ir/11-backup-resilience-destination.md
  Chemins préférés : C:\LabBackups\tradingcampany-engineering\mysql\...
  Interdit : artefact sous le volume Docker engineering_mysql_data.

.EXAMPLE
  powershell ./scripts/backup/verify-backup-integrity.ps1 -DryRun
  powershell ./scripts/backup/verify-backup-integrity.ps1 -BackupPath C:\LabBackups\tradingcampany-engineering\mysql\example.sql.zst.age
#>
[CmdletBinding()]
param(
  [string]$BackupPath = "",
  [string]$Sha256Path = "",
  [switch]$DryRun
)

$ErrorActionPreference = "Stop"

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

Write-Host "=== verify-backup-integrity (no DB I/O) ==="
Write-Host "Checklist: docs/ir/templates/backup-integrity-checklist.md"
Write-Host "Destination: docs/ir/11-backup-resilience-destination.md"
Write-Host "Preferred : C:\LabBackups\tradingcampany-engineering\mysql\"

$steps = @(
  "1. Confirmer chemin artefact hors volume Docker MySQL + présence",
  "2. Recalculer SHA-256 et comparer au fichier .sha256",
  "3. (Optionnel, hors script) déchiffrer en temp ACL restreint",
  "4. (Optionnel) inspecter markers mysqldump — sans mysql import",
  "5. Ne jamais pointer restore vers :3307 sans autorisation; :3308 interdit"
)

Write-Host "`n--- Étapes ---"
$steps | ForEach-Object { Write-Host $_ }

if ($DryRun -or [string]::IsNullOrWhiteSpace($BackupPath)) {
  Write-Host "`n[DRY-RUN / NO PATH] Aucune vérification fichier exécutée. Aucune connexion MySQL."
  Write-Host "EXIT_CODE_CONTRACT: 0=OK/dry-run; 2=introuvable ou chemin volume Docker; 3=checksum mismatch"
  exit 0
}

if (Test-ForbiddenDockerVolumePath -Path $BackupPath) {
  Write-Host "ERROR: REFUS: BackupPath sous volume Docker MySQL (SPOF). Déplacer l’artefact vers C:\LabBackups\..." -ForegroundColor Red
  exit 2
}

if (-not (Test-Path -LiteralPath $BackupPath)) {
  Write-Host "ERROR: Fichier introuvable: $BackupPath (aucune action DB)" -ForegroundColor Red
  exit 2
}

$item = Get-Item -LiteralPath $BackupPath
Write-Host "`nFichier: $($item.FullName)"
Write-Host "Taille : $($item.Length) octets"

$hash = Get-FileHash -LiteralPath $BackupPath -Algorithm SHA256
Write-Host "SHA256 : $($hash.Hash)"

if (-not $Sha256Path) {
  $Sha256Path = "$BackupPath.sha256"
}

if (Test-Path -LiteralPath $Sha256Path) {
  $expectedRaw = (Get-Content -LiteralPath $Sha256Path -Raw).Trim()
  # Accept "HASH" or "HASH  filename"
  $expected = ($expectedRaw -split "\s+")[0]
  if ($expected.ToUpperInvariant() -eq $hash.Hash.ToUpperInvariant()) {
    Write-Host "Checksum: OK (match $Sha256Path)"
  } else {
    Write-Host "ERROR: Checksum: ÉCHEC (attendu $expected)" -ForegroundColor Red
    exit 3
  }
} else {
  Write-Warning "Pas de fichier .sha256 voisin — noter l’empreinte ci-dessus et compléter la checklist."
}

Write-Host "`nOK lecture locale. Aucun backup/restore MySQL n’a été déclenché."
exit 0
