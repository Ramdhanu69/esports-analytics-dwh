# stop.ps1 - Clean shutdown of local project services
$ErrorActionPreference = "SilentlyContinue"

$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$projectRoot = Split-Path -Parent $scriptDir
$pgData = Join-Path $projectRoot "data\pgdata"

Write-Host "Stopping PostgreSQL cluster..." -ForegroundColor Yellow
pg_ctl -D $pgData -m fast stop
Write-Host "PostgreSQL cluster stopped." -ForegroundColor Green
