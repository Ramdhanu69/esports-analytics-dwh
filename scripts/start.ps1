# start.ps1 - Starts local project services
$ErrorActionPreference = "Stop"

$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$projectRoot = Split-Path -Parent $scriptDir
$pgData = Join-Path $projectRoot "data\pgdata"
$pgLog = Join-Path $projectRoot "data\pg.log"

$portListening = Get-NetTCPConnection -LocalPort 5432 -State Listen -ErrorAction SilentlyContinue
if (!$portListening) {
    Write-Host "Starting PostgreSQL cluster..." -ForegroundColor Cyan
    pg_ctl -D $pgData -l $pgLog start
    Start-Sleep -Seconds 2
    Write-Host "PostgreSQL started on port 5432." -ForegroundColor Green
} else {
    Write-Host "PostgreSQL already running on port 5432." -ForegroundColor Green
}
