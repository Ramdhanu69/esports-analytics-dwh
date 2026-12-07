# test.ps1 - Run automated test suite
$ErrorActionPreference = "Stop"

$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$projectRoot = Split-Path -Parent $scriptDir

$env:PYTHONPATH = "$projectRoot\src"
Write-Host "Running pytest on $projectRoot\tests..." -ForegroundColor Cyan
pytest "$projectRoot\tests" -v
exit $LASTEXITCODE
