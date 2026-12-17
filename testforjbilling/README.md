# jBilling test databases for a new system

This folder lets the Playwright tests (TC-JB-01..20) run on a jBilling installation that is being set up for the first time.

## Files

| File | What it is |
|---|---|
| `jbilling_DB-A_with_context.db` 
| `jbilling_DB-B_with_context.db` 
| `load_into_jbilling.py` | Loads one of these files into jBilling's PostgreSQL database and saves it as the prepared database the tests restore |

### Inside each .db file
  - the BRIDGE-generated rows;
  
## Requirements on the new system

- jBilling 3.0.1 (commit `748ed1d`) with PostgreSQL 9.6, user `jbilling`, database `jbilling_test`.
- The database must be in the "built-in system data only" state: schema plus jBilling's system rows, no company or users. That is the state `load-system-data.ps1` (from the jBilling environment) produces.
- Python 3 (standard library only) and `psql.exe`.
- For the tests themselves: Node.js (the one in `jbilling_env\node` works), Microsoft Edge and Playwright 1.60. The Playwright scripts (`ui_tests\run.js`, `lib.js`), `results\state_A.json` and `state_B.json` (admin login for each database) and `context_A_cer.sql` are in this folder.

## Steps on the new system (PowerShell, jBilling stopped)

All paths below are relative. Run every command from this folder (the one that holds this README). The jBilling environment folder `jbilling_env` is expected two levels up (`..\..\jbilling_env`); if it is somewhere else, change that part of the paths.

1. Put the database into the fresh state:

```powershell
& ..\..\jbilling_env\load-system-data.ps1
```

2. Load DB-A and save it as the prepared database the tests use:

```powershell
$env:PSQL = (Resolve-Path ..\..\jbilling_env\pgsql\bin\psql.exe).Path
python load_into_jbilling.py jbilling_DB-A_with_context.db snap_a_arranged
```

3. Repeat steps 1 and 2 for DB-B, with `jbilling_DB-B_with_context.db` and `snap_b_arranged`.

4. Install Playwright once (needs internet), then run the tests. Test runs are written to `ui_tests\runs\`.

```powershell
Set-Location .\ui_tests
& ..\..\..\jbilling_env\node\npm.cmd install
& ..\..\..\jbilling_env\node\node.exe run.js all
```




