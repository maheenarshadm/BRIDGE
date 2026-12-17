# Spree test plan: database TP-A and its Playwright test scripts

Runs the 21 test cases of the Spree test plan ("Spree Test Plan (21 DMN rules) - black-box steps") on a Spree that
runs for the first time: the test database is attached to the new Spree first, then the Playwright scripts test it
through Spree's admin dashboard and storefront.

## Contents

| File | What it is |
|---|---|
| `TP-A.db` | The test database (SQLite, BRIDGE's format). See below. |
| `attach_db.py` | Attaches `TP-A.db` to a first-run Spree:
| `config.json` | Where Spree, PostgreSQL, the front ends and Playwright are on this computer. |
| `playwright/` | One script per test case (`TC-SP-01_CGE-R1.mjs` ... `TC-SP-21_VTS-R3.mjs`), `run_all.mjs`, and the shared steps `spree_ui.mjs`. |
| `check_results.py` | PASS/FAIL per test case for the last Playwright run. |
| `spree_api.py` | Spree Admin/Store API client used by `attach_db.py` (standard library only). |

### TP-A.db

| `TEST_CASES` | The 21 test cases: rule, subject row, DMN inputs, expected DMN output, front end, coupon code, order. |
| `PACKAGE_INFO` | Database name, origin, day convention, test-side constants. |

## What the new system needs

- Spree 6 (spree/spree 835e1ed with spree-starter) on PostgreSQL, started on a database that has only Spree's seed
  data: no admin account yet, no orders. This is the state right after Spree's own first setup
  (`bin/rails db:prepare` or `db:create db:schema:load db:migrate db:seed`).
- Spree's admin dashboard (packages/dashboard-starter) and the Next.js storefront (spree/storefront 0916c66).
- `psql` (PostgreSQL client), Python 3.9 or later, Node.js with `@playwright/test` installed (the storefront's dev
  dependencies include it), and Microsoft Edge (or set `browser_channel` to `""` to use Playwright's Chromium).

## Steps

1. Edit `config.json`:

   | Key | Meaning |
   |---|---|
   | `spree_url`, `dashboard_url`, `storefront_url` | Addresses of Spree, the dashboard and the storefront |
   | `psql`, `pg` | psql executable and Spree's database (password from the environment variable named in `password_env`, if needed) |
   | `setup_token_command` | PowerShell command that prints Spree's first-run setup token (`bin/rails spree:setup:token` in the Spree server folder). Alternatively set the environment variable `SPREE_SETUP_TOKEN`. |
   | `credentials_file` | Where the generated admin credentials are saved (default `work/admin.json`, git-ignored) |
   | `storefront_env_file` | The storefront's `.env.local`; the store's publishable key is written there (or `null` to skip) |
   | `playwright_package_json` | A `package.json` whose `node_modules` has `@playwright/test` |
   | `spree_log_file` | Optional: Spree's `log/development.log` (shows the storefront's calls in the results) |

2. Start Spree (first run, empty), then attach the database:

   ```powershell
   python attach_db.py
   ```

   This creates the first admin, loads the 61 BRIDGE rows, applies the context data and writes `work/testdata.json`
   (plus `work/load_report.csv`, `work/context_applied.csv`, `work/http_log.jsonl`).

3. Start (or restart) the admin dashboard and the storefront. Then open the storefront product page
   `<storefront_url>/products/at-product-50-00-fe00` once in a browser. It must show the product ("AT product 50.00
   fe00", Add to Cart). If it shows "404 This page could not be found" although the product exists, the storefront's
   development server did not build its product page: stop the storefront, start it again and reload the page.

4. Run the test cases, all or one:

   ```powershell
   node playwright/run_all.mjs
   ```

   ```powershell
   node playwright/TC-SP-14_ULE-R3.mjs
   ```

   Screenshots of every step and the observations go to `results/<timestamp>/`.

5. Get the verdicts:

   ```powershell
   python check_results.py
   ```

   

Attach TP-A once per fresh Spree database: a test case that applies a code leaves it on its order, so a second run
needs a fresh database (and an empty `work/` folder).
