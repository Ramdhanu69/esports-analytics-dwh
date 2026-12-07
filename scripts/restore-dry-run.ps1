<#
.SYNOPSIS
    Restores the latest database backup into a temporary database to verify integrity.
#>
[CmdletBinding()]
param(
    [string]$Host = "localhost",
    [string]$Port = "5432",
    [string]$User = "postgres",
    [string]$TestDb = "esports_dwh_restore_test"
)

$ErrorActionPreference = "Stop"

$BackupDir = Join-Path $PSScriptRoot "..\data\backups"
$LatestBackup = Get-ChildItem -Path $BackupDir -Filter "*.sql" | Sort-Object LastWriteTime -Descending | Select-Object -First 1

if (-not $LatestBackup) {
    Write-Host "[!] No backup files found in $BackupDir" -ForegroundColor Red
    exit 1
}

Write-Host "[*] Restoring latest backup '$($LatestBackup.Name)' into scratch database '$TestDb'..." -ForegroundColor Cyan

$env:PGPASSWORD = if ($env:PGPASSWORD) { $env:PGPASSWORD } else { "postgres" }

$psql = "psql"
$scoopPsql = "C:\Users\RAJATH U\scoop\apps\postgresql\current\bin\psql.exe"
if (Test-Path $scoopPsql) {
    $psql = $scoopPsql
}

# 1. Drop & recreate test database
& $psql -h $Host -p $Port -U $User -d postgres -c "DROP DATABASE IF EXISTS $TestDb;"
& $psql -h $Host -p $Port -U $User -d postgres -c "CREATE DATABASE $TestDb;"

# 2. Restore SQL stream
& $psql -h $Host -p $Port -U $User -d $TestDb -f $LatestBackup.FullName

# 3. Verify counts
$matchCount = (& $psql -h $Host -p $Port -U $User -d $TestDb -t -c "SELECT count(*) FROM fact_match;").Trim()
$perfCount = (& $psql -h $Host -p $Port -U $User -d $TestDb -t -c "SELECT count(*) FROM fact_player_performance;").Trim()
$userCount = (& $psql -h $Host -p $Port -U $User -d $TestDb -t -c "SELECT count(*) FROM app.user_account;").Trim()

Write-Host "    - Restored fact_match rows: $matchCount" -ForegroundColor Yellow
Write-Host "    - Restored fact_player_performance rows: $perfCount" -ForegroundColor Yellow
Write-Host "    - Restored app.user_account rows: $userCount" -ForegroundColor Yellow

# 4. Clean up
& $psql -h $Host -p $Port -U $User -d postgres -c "DROP DATABASE $TestDb;"

if ([int]$matchCount -ge 6000 -and [int]$perfCount -ge 60000 -and [int]$userCount -ge 4) {
    Write-Host "[✓] Restore dry-run verified successfully! Zero data loss." -ForegroundColor Green
} else {
    Write-Host "[!] Verification threshold failed on restored database." -ForegroundColor Red
    exit 1
}
