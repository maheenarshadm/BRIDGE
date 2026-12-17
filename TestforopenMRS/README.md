# OpenMRS BRIDGE test databases and Playwright test scripts

This package runs the 53 OpenMRS (C03) BRIDGE test cases on a new OpenMRS that has just been installed. Each test
database is loaded automatically into OpenMRS's MariaDB database, and the Playwright scripts then test OpenMRS
through its screens.

> **Warning: use a test installation only.** Before each test database is loaded, the OpenMRS database is reset to
> the copy taken right after installation. Anything entered in OpenMRS after that copy is lost.

## Contents

| Folder / file | Content |
|---|---|
| `test_dbs\` | The 8 test databases (P08, P09, P12, P41, P42, P46, P49, P52). |
| `loader\load_test_db.py` | Loads a test database into the MariaDB database OpenMRS uses. |
| `loader\openmrs_tables.json` | Column types and keys of the OpenMRS tables the loader writes. |
| `playwright_tests\` | The test scripts: `run.js` and `lib.js` (Playwright, 49 screen cases), `run_api.py` (4 order cases through the REST API, because the legacy UI has no order screen), `test_cases.json` (the 53 cases with their expected results), `judge.py` (PASS / FAIL verdicts) and `session.py` (stops and starts OpenMRS and loads a database between tests). |
| `run_all.ps1` | Runs everything. |
| `config.example.json` | Template for `config.json`. |
| `package.json` | Playwright version (1.60.0). |

### The test databases

Each test database is a SQLite file in the format BRIDGE generates:
- the same tables and columns;
- the generated ids;
- day numbers instead of dates (day 0 = the test day).

It holds:
- **The data BRIDGE generated.**

## Requirements

1. **OpenMRS, the same build as tested,** on Tomcat 11 and Java 21:
   - openmrs-core 3.0.0-SNAPSHOT, commit `24946d82274e1cbe0c192ffebab0ed2c33073042`;
   - Legacy UI module, commit `d398cbd`;
   - REST Web Services module, commit `4d6d9cc5de25218e8f4242d68dcfcd43d57dcc4b`.
2. **MariaDB 10.11** as OpenMRS's database, with the client programs `mariadb.exe` and `mariadb-dump.exe`.
3. **A fresh installation:** at the first start, install with the core data only and **no demo data**.
4. **Python 3.9 or newer.** Only the standard library is used.
5. **Node.js 18 or newer.** In this folder, run:

```powershell
npm install
```

```powershell
npx playwright install msedge
```

To use Playwright's own Chromium instead, run `npx playwright install chromium` and set `"browser_channel": ""` in the config.

## Set-up (once)

1. Copy `config.example.json` to `config.json` and fill it in:
   - `openmrs_url`: for example `http://localhost:8080/openmrs`.
   - `admin_user`. The admin password goes in an environment variable named in `admin_password_env`, or in `admin_password`.
   - `db`: the paths to `mariadb.exe` and `mariadb-dump.exe`, and the host, port, database name and user OpenMRS uses. The password goes in an environment variable named in `password_env`, or in `password`.
   - `openmrs_stop_cmd` and `openmrs_start_cmd`: the commands that stop and start this OpenMRS, for example Tomcat's `shutdown.bat` / `startup.bat`, or `net stop` / `net start` for a Windows service.
   - `log_files` (optional): `openmrs.log` and Tomcat's console log. They are kept as evidence only.
2. Set the passwords in the PowerShell window you will run the tests from. They are never printed:

```powershell
$env:OPENMRS_ADMIN_PASSWORD = Read-Host 'OpenMRS admin password'
```

```powershell
$env:OPENMRS_DB_PASSWORD = Read-Host 'OpenMRS database password'
```

3. While the freshly installed OpenMRS is running, save its database as the baseline:

```powershell
python loader\load_test_db.py baseline-save
```

## Run the tests

All 8 databases (about 10 minutes each):

```powershell
.\run_all.ps1
```

or only some of them:

```powershell
.\run_all.ps1 P08 P41
```

For each database, the run:
1. stops OpenMRS;
2. resets the database to the baseline;
3. loads the test database;
4. starts OpenMRS;
5. logs in and rebuilds the search index;
6. runs that database's test cases in the browser.

After the screen cases, the 4 order cases run through the REST API, and `judge.py` writes the results:
- `results\results_table.csv`: one row per test case;
- `results\summary.txt`: the counts;
- `results\PNN\raw.json` and screenshots: every step, the messages shown, and the database rows before and after each save.

**Expected result** (as on the tested system):
- 51 PASS;
- 2 FAIL: TC-OM-35 CPN.R4 and TC-OM-42 OVR.R6, both faults of OpenMRS.

The case numbers are the same as in the test plan. TC-OM-14 (IUC.R2) and TC-OM-16 (IFV.R1) are not in the
suite: no BRIDGE database has data for these two rules.

## Load one database by hand

Use this to look at the data in OpenMRS. Stop OpenMRS first, then run:

```powershell
python loader\load_test_db.py import P08
```

Start OpenMRS, log in, and run Administration > Search Index > Rebuild Search Index. Then search for "Bridge P".

The loader writes `state\load\P08\` with these files:
- `load.sql`: the statements it ran;
- `load_report.csv`: each row, loaded or rejected;
- `id_map.csv`;
- `load_summary.txt`.

It stops with an error if any row is rejected. To write only `load.sql` without changing anything, add `--dry-run`.

### What the loader changes when loading

The loader changes only values that depend on the target OpenMRS:
- **Ids:** renumbered per table from 501 (listed in `id_map.csv`). The legacy UI cannot read back ids of 1,000 or more.
- **Dates:** day numbers become dates counted from the day of loading.
- **Datatype, class and location names:** replaced by the ids of that OpenMRS.
- **Audit users:** set to the admin user.
- **Global properties:** `concept.true = 1` and `concept.false = 2` are set. The Boolean answer of an observation needs them, and a fresh installation does not set them.

## Things to know

- **Day of the run:** the test day is the day of loading, and each database is loaded again at the start of its session. Don't let a session run past midnight.
- **Order cases use `POST /encounter`:** the order cases send their order inside `POST /encounter`. On MariaDB a direct `POST /order` fails with "Too many tables; MariaDB can only use 61 tables in a join".
