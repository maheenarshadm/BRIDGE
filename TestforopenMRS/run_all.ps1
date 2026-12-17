# Runs the whole test suite on the new system: for each test database (or the ones given),
# stop OpenMRS -> restore the fresh-installation baseline -> import the test database -> start OpenMRS ->
# run the screen test cases (Playwright), then the REST API test cases, then judge all results.
#   .\run_all.ps1                 all 8 test databases
#   .\run_all.ps1 P08 P41         chosen test databases
param([string[]]$Databases)
$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
$cfg = Get-Content config.json -Raw | ConvertFrom-Json
$py = 'python'
if ($cfg.python) { $py = $cfg.python }
if (-not (Test-Path state\baseline.sql)) { throw 'No baseline yet: run "python loader\load_test_db.py baseline-save" on the fresh OpenMRS first.' }
& node playwright_tests\run.js @Databases
if ($LASTEXITCODE -ne 0) { throw 'screen test cases stopped (see the output above)' }
& $py playwright_tests\run_api.py @Databases
if ($LASTEXITCODE -ne 0) { throw 'API test cases stopped (see the output above)' }
& $py playwright_tests\judge.py
Get-Content results\summary.txt
