<#
.SYNOPSIS
    Performs a point-in-time PostgreSQL database backup for MATCH/INTEL.
.DESCRIPTION
    Dumps esports_dw into a timestamped SQL backup file in data/backups/.
#>
[CmdletBinding()]
param(
    [string]$Database = "esports_dwh",
    [string]$Host = "localhost",
    [string]$Port = "5432",
    [string]$User = "postgres"
)

$ErrorActionPreference = "Stop"

$BackupDir = Join-Path $PSScriptRoot "..\data\backups"
if (-not (Test-Path $BackupDir)) {
    New-Item -ItemType Directory -Path $BackupDir -Force | Out-Null
}

$Timestamp = Get-Date -Format "yyyyMMdd_HHmmss"
$BackupFile = Join-Path $BackupDir "${Database}_backup_${Timestamp}.sql"

Write-Host "[*] Executing database backup for '$Database' -> $BackupFile" -ForegroundColor Cyan

$env:PGPASSWORD = if ($env:PGPASSWORD) { $env:PGPASSWORD } else { "postgres" }

$pgDump = "pg_dump"
$scoopPg = "C:\Users\RAJATH U\scoop\apps\postgresql\current\bin\pg_dump.exe"
if (Test-Path $scoopPg) {
    $pgDump = $scoopPg
}

& $pgDump -h $Host -p $Port -U $User -F p -f $BackupFile $Database

if ($LASTEXITCODE -eq 0) {
    $size = (Get-Item $BackupFile).Length / 1MB
    Write-Host ("[✓] Backup successful: {0} ({1:N2} MB)" -f (Split-Path -Leaf $BackupFile), $size) -ForegroundColor Green
} else {
    Write-Host "[!] Backup failed with exit code $LASTEXITCODE" -ForegroundColor Red
    exit 1
}
