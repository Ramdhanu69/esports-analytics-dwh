# setup.ps1 - Automated Setup for Esports Match Analytics DWH
$ErrorActionPreference = "Stop"

$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$projectRoot = Split-Path -Parent $scriptDir
$pgData = Join-Path $projectRoot "data\pgdata"
$pgLog = Join-Path $projectRoot "data\pg.log"

Write-Host "=== Setting up Esports Match Analytics DWH ===" -ForegroundColor Cyan

# 1. Start PostgreSQL if not already running
$portListening = Get-NetTCPConnection -LocalPort 5432 -State Listen -ErrorAction SilentlyContinue
if (!$portListening) {
    Write-Host "Starting dedicated PostgreSQL server on port 5432..." -ForegroundColor Yellow
    if (!(Test-Path "$pgData\PG_VERSION")) {
        initdb -D $pgData -U postgres -A trust -E UTF8
    }
    pg_ctl -D $pgData -l $pgLog start
    Start-Sleep -Seconds 2
} else {
    Write-Host "PostgreSQL is already running on port 5432." -ForegroundColor Green
}

# 2. Ensure databases exist
foreach ($db in @("esports_dwh", "esports_dwh_test")) {
    $check = psql -h 127.0.0.1 -U postgres -tAc "SELECT 1 FROM pg_database WHERE datname='$db';"
    if ($check -ne "1") {
        Write-Host "Creating database $db..." -ForegroundColor Yellow
        createdb -h 127.0.0.1 -U postgres $db
    }
}

# 3. Run smoke test
$env:PYTHONPATH = "$projectRoot\src"
python "$scriptDir\smoke_test.py"
if ($LASTEXITCODE -eq 0) {
    Write-Host "=== Setup completed successfully! ===" -ForegroundColor Green
} else {
    Write-Host "Setup verification failed!" -ForegroundColor Red
    exit 1
}
