"""Puts one test database (test_dbs/*_test.db) into the MariaDB database of a running-for-the-first-time OpenMRS.

    python loader/load_test_db.py baseline-save            once, right after OpenMRS's first start (fresh install)
    python loader/load_test_db.py import P08               restore the baseline, then load test database P08
    python loader/load_test_db.py import P08 --dry-run     only write state/load/P08/load.sql (nothing is changed)
    options: --test-day YYYY-MM-DD (default: today), --no-reset (load on top of the current data),
             --lookups FILE (dry run with no database: OpenMRS datatype / class / location / admin ids from FILE)

OpenMRS must be stopped for "import" (playwright_tests/session.py does that); "baseline-save" works while it runs.

What "import" does:
 1. Restores state/baseline.sql: the OpenMRS database exactly as the fresh installation left it, so every test
    database starts from the same clean system (the dump recreates every table; no DROP DATABASE privilege needed).
 2. Sets the global properties concept.true = 1 and concept.false = 2 (the Boolean answer of an observation needs
    them; a fresh installation has the True/False concepts but does not register them).
 3. Inserts the rows of the test database, BRIDGE rows first, then the context rows (table TEST_CONTEXT_ROWS), one row
    per statement with foreign keys and all MariaDB constraints on; rows that fail because a parent comes later are
    retried until nothing changes. Conversions that depend on the target system (format only, values unchanged):
      F1 ids renumbered per table from 501 (the legacy UI cannot read back ids of 1,000 and more: "1,032,000,001");
         every old -> new id is written to id_map.csv (the test cases address records by these ids)
      F2 day number n -> test day + n (generated day 0 = the test day = the day of the import)
      F3 'true' / 'false' -> 1 / 0
      F6 datatype / class names -> the ids of OpenMRS's own datatype / class of that name; "Unknown Location" -> the id
         of OpenMRS's location of that name
      audit columns (creator, changed_by, voided_by, retired_by) -> the admin user; date_created of context rows and
      missing date_created -> the import time. Not loaded: the generated users (only audit creators) and generated
      datatype rows whose id is a name (OpenMRS's own datatypes are used).
 4. Writes state/load/<db>/: load.sql, load_report.csv, id_map.csv, load_summary.txt.
"""
import argparse
import csv
import datetime
import glob
import json
import os
import re
import sqlite3
import subprocess
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)   # the package folder
CONFIG = os.path.join(ROOT, 'config.json')
STATE = os.path.join(ROOT, 'state')
BASELINE = os.path.join(STATE, 'baseline.sql')
AUDIT_FKS = {'creator', 'changed_by', 'voided_by', 'retired_by'}
BLOCK = 501
UNKNOWN_LOCATION = 'Unknown Location'
ORDER = ['concept_datatype', 'concept_class', 'users', 'person', 'concept', 'concept_name', 'concept_numeric',
         'drug', 'location', 'care_setting', 'encounter_type', 'order_type', 'patient_identifier_type',
         'program', 'program_workflow', 'program_workflow_state', 'patient', 'provider', 'encounter',
         'patient_program', 'patient_state', 'patient_identifier', 'orders', 'obs']
CONTEXT_ORDER = ['concept', 'concept_numeric', 'concept_name', 'person_name', 'obs']
GLOBAL_PROPERTIES = {'concept.true': '1', 'concept.false': '2'}


# ---- configuration and MariaDB access (also used by the test scripts) ----


def config():
    if not os.path.exists(CONFIG):
        raise SystemExit(f'missing {CONFIG}: copy config.example.json to config.json and fill it in')
    return json.load(open(CONFIG, encoding='utf-8'))


def secret(section, key):
    """section[key], or the environment variable named in section[key + '_env']."""
    if section.get(key):
        return section[key]
    env = section.get(f'{key}_env')
    if env and os.environ.get(env):
        return os.environ[env]
    raise SystemExit(f'no value for "{key}": set it in config.json or set the environment variable '
                     f'"{env or key.upper()}"')


def admin_login():
    c = config()
    return c['admin_user'], secret(c, 'admin_password')


def _defaults_file(db):
    fd, path = tempfile.mkstemp(suffix='.cnf')
    with os.fdopen(fd, 'w') as f:
        f.write(f'[client]\nuser={db["user"]}\npassword={secret(db, "password")}\nhost={db.get("host", "localhost")}\n'
                f'port={db.get("port", 3306)}\nprotocol=TCP\n')
    return path


def run(tool, args, stdin=None):
    """tool: 'client' or 'dump' (paths in config.json db.client / db.dump). Returns (code, stdout, stderr)."""
    db = config()['db']
    cnf = _defaults_file(db)
    try:
        p = subprocess.run([db[tool], f'--defaults-extra-file={cnf}'] + list(args), input=stdin,
                           capture_output=True, text=True, encoding='utf-8')
        return p.returncode, p.stdout, p.stderr
    finally:
        os.remove(cnf)


def database():
    return config()['db']['database']


def query(sql):
    """Rows as lists of strings (NULL -> None)."""
    code, out, err = run('client', ['-N', '-B', '--raw', database(), '-e', sql])
    if code:
        raise RuntimeError(err.strip())
    return [[None if v == 'NULL' else v for v in line.split('\t')] for line in out.splitlines()]


def query_table(sql):
    """{columns, rows} or {error}."""
    code, text, err = run('client', ['-B', '--raw', database(), '-e', sql])
    if code:
        return {'sql': sql, 'error': err.strip()}
    lines = text.splitlines()
    cols = lines[0].split('\t') if lines else []
    return {'sql': sql, 'columns': cols,
            'rows': [[None if v == 'NULL' else v for v in ln.split('\t')] for ln in lines[1:]]}


def script(sql_text):
    """Runs a SQL script and continues after errors. Returns (code, stdout, stderr)."""
    return run('client', ['-N', '-B', '--force', database()], stdin=sql_text)


# ---- import ----

def test_db(name):
    hits = glob.glob(os.path.join(ROOT, 'test_dbs', f'*pool{name[1:]}_test.db')) if re.fullmatch(r'P\d\d', name) \
        else [name]
    if len(hits) != 1 or not os.path.exists(hits[0]):
        raise SystemExit(f'test database {name} not found in test_dbs/')
    return hits[0]


def baseline_save(force):
    if os.path.exists(BASELINE) and not force:
        raise SystemExit(f'{BASELINE} exists already (use --force to replace it)')
    n = int(query("select count(*) from person_name where given_name = 'Bridge'")[0][0])
    if n:
        raise SystemExit('the database already holds BRIDGE test rows: the baseline must be the fresh installation')
    code, dump, err = run('dump', ['--single-transaction', '--routines', '--triggers', database()])
    if code:
        raise SystemExit(err)
    os.makedirs(STATE, exist_ok=True)
    open(BASELINE, 'w', encoding='utf-8').write(dump)
    print(json.dumps({'baseline': BASELINE, 'kb': os.path.getsize(BASELINE) // 1024}))


def baseline_restore():
    if not os.path.exists(BASELINE):
        raise SystemExit('no baseline: run "python loader/load_test_db.py baseline-save" on the fresh installation')
    code, _, err = run('client', [database()], stdin=open(BASELINE, encoding='utf-8').read())
    if code:
        raise SystemExit(err)


def read_test_db(path):
    con = sqlite3.connect(path)
    con.row_factory = sqlite3.Row
    tables = [r[0] for r in con.execute("select name from sqlite_master where type='table'")
              if r[0] != 'TEST_CONTEXT_ROWS']
    rows = {t.lower(): [{k.lower(): r[k] for k in r.keys()} for r in con.execute(f'select * from "{t}" order by rowid')]
            for t in tables}
    context = {(t.lower(), k) for t, k in con.execute('select table_name, row_key from TEST_CONTEXT_ROWS')}
    return rows, context


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('command', choices=['baseline-save', 'import'])
    ap.add_argument('db', nargs='?')
    ap.add_argument('--test-day')
    ap.add_argument('--dry-run', action='store_true')
    ap.add_argument('--no-reset', action='store_true')
    ap.add_argument('--force', action='store_true')
    ap.add_argument('--lookups', help='dry run without a database: JSON file with the OpenMRS lookups')
    a = ap.parse_args()
    if a.command == 'baseline-save':
        return baseline_save(a.force)
    if not a.db:
        raise SystemExit('which test database? e.g. P08')
    load(a.db, a.test_day, a.dry_run or bool(a.lookups), a.no_reset, a.lookups)


def load(db_arg, test_day=None, dry_run=False, no_reset=False, lookups=None):
    path = test_db(db_arg)
    name = 'P' + re.search(r'pool(\d\d)', os.path.basename(path)).group(1)
    S = json.load(open(os.path.join(HERE, 'openmrs_tables.json'), encoding='utf-8'))
    coltype, nullable, pk, fk = S['coltype'], S['nullable'], S['pk'], S['fk']
    today = datetime.date.fromisoformat(test_day) if test_day else datetime.date.today()
    load_time = datetime.datetime.now().replace(microsecond=0).isoformat(sep=' ')
    out_dir = os.path.join(STATE, 'load', name)
    os.makedirs(out_dir, exist_ok=True)
    rows, context = read_test_db(path)

    if not dry_run and not no_reset:
        baseline_restore()
    if lookups:   # dry run without a database: {datatypes: {name: id}, classes: {name: id}, unknown_location, admin}
        lk = json.load(open(lookups, encoding='utf-8'))
        sut_dt, sut_cc, sut_loc, admin = lk['datatypes'], lk['classes'], lk['unknown_location'], lk['admin']
    else:
        sut_dt = {n: int(i) for i, n in query('select concept_datatype_id, name from concept_datatype')}
        sut_cc = {n: int(i) for i, n in query('select concept_class_id, name from concept_class')}
        sut_loc = int(query(f"select location_id from location where name = '{UNKNOWN_LOCATION}' "
                                   "and retired = 0")[0][0])
        admin = int(query("select user_id from users where system_id = 'admin' or username = 'admin' "
                                 "order by user_id limit 1")[0][0])

    def is_context(t, r):
        key = (pk.get(t) or [None])[0]
        return (t, r.get(key)) in context

    mapped = set(rows)

    def canon(t):
        while len(pk.get(t, [])) == 1 and fk.get(t, {}).get(pk[t][0]) in mapped and fk[t][pk[t][0]] != t:
            t = fk[t][pk[t][0]]
        return t
    idmap, next_id = {}, {}

    def new_id(t, v):
        t = canon(t)
        m = idmap.setdefault(t, {})
        if v not in m:
            m[v] = next_id.get(t, BLOCK)
            next_id[t] = m[v] + 1
            if m[v] >= 1000:
                raise SystemExit(f'{t}: more than {1000 - BLOCK} ids')
        return m[v]

    def convert(t, c, v):
        """(value, skip). skip: the column is left to its default (a NULL in a NOT NULL column)."""
        if v is None:
            return None, not nullable.get(t, {}).get(c, True)
        if c in AUDIT_FKS and fk.get(t, {}).get(c) == 'users':
            return admin, False
        if t == 'concept' and c == 'datatype_id' and isinstance(v, str) and not v.lstrip('-').isdigit():
            return sut_dt[v], False
        if t == 'concept' and c == 'class_id' and isinstance(v, str) and not v.lstrip('-').isdigit():
            return sut_cc[v], False
        if v == UNKNOWN_LOCATION and fk.get(t, {}).get(c) == 'location':
            return sut_loc, False
        target = fk.get(t, {}).get(c) or (t if c in pk.get(t, []) and len(pk.get(t, [])) == 1 else None)
        if target in mapped and isinstance(v, (int, float)) and float(v).is_integer():
            return new_id(target, int(v)), False
        ct = coltype.get(t, {}).get(c, '')
        if ct in ('tinyint(1)', 'bit(1)') and isinstance(v, str) and v.lower() in ('true', 'false'):
            return (1 if v.lower() == 'true' else 0), False
        if (ct == 'date' or ct.startswith('datetime') or ct.startswith('timestamp')) and isinstance(v, (int, float)):
            d = today + datetime.timedelta(days=int(v))
            return (d.isoformat() if ct == 'date' else f'{d.isoformat()} 00:00:00'), False
        return v, False

    def literal(v):
        if v is None:
            return 'NULL'
        if isinstance(v, bool):
            return '1' if v else '0'
        if isinstance(v, (int, float)):
            return repr(v)
        return "'" + str(v).replace('\\', '\\\\').replace("'", "''") + "'"

    statements = []   # (kind, table, id, row or None, reason)
    for t in [x for x in ORDER if x in rows] + sorted(set(rows) - set(ORDER)):
        for r in rows[t]:
            if is_context(t, r):
                continue
            rid = r.get((pk.get(t) or [None])[0])
            if t == 'users':
                statements.append(('BRIDGE', t, rid, None, 'not loaded: generated users are only audit creators'))
            elif t == 'concept_datatype' and isinstance(rid, str) and not rid.lstrip('-').isdigit():
                statements.append(('BRIDGE', t, rid, None, f'not loaded: concepts use OpenMRS\'s own "{rid}"'))
            else:
                statements.append(('BRIDGE', t, rid, r, ''))
    for t in CONTEXT_ORDER:
        for r in rows.get(t, []):
            if is_context(t, r):
                statements.append(('context', t, r[pk[t][0]], r, ''))
    for kind, t, rid, r, _ in statements:   # primary keys first, so a dangling reference never takes a row's id
        if r is not None and len(pk.get(t, [])) == 1 and isinstance(rid, (int, float)) and float(rid).is_integer():
            new_id(t, int(rid))
    sql_of = {}
    for i, (kind, t, rid, r, _) in enumerate(statements):
        if r is None:
            continue
        names, lits = [], []
        for c, v in r.items():
            if c not in coltype.get(t, {}) or (kind == 'context' and v is None):
                continue
            nv, skip = convert(t, c, v)
            if not skip:
                names.append(c)
                lits.append(literal(nv))
        if 'date_created' in coltype.get(t, {}) and 'date_created' not in names:
            names.append('date_created')
            lits.append(literal(load_time))
        if kind == 'context' and 'date_created' in names:
            lits[names.index('date_created')] = literal(load_time)
        sql_of[i] = f'INSERT INTO `{t}` ({", ".join(names)}) VALUES ({", ".join(lits)});'

    with open(os.path.join(out_dir, 'load.sql'), 'w', encoding='utf-8') as fh:
        fh.write('\n'.join(sql_of[i] for i in sorted(sql_of)) + '\n')
    with open(os.path.join(out_dir, 'id_map.csv'), 'w', newline='', encoding='utf-8') as fh:
        w = csv.writer(fh)
        w.writerow(['table', 'generated_or_context_id', 'openmrs_id'])
        for t, m in sorted(idmap.items()):
            for k, v in sorted(m.items(), key=lambda kv: kv[1]):
                w.writerow([t, k, v])
    if dry_run:
        print(json.dumps({'dry_run': name, 'statements': len(sql_of), 'out': out_dir}))
        return

    occupied = []
    for t in sorted({canon(t) for t in idmap}):
        key = (pk.get(t) or [None])[0]
        if key and int(query(f'select count(*) from `{t}` where `{key}` >= {BLOCK}')[0][0]):
            occupied.append(t)
    if occupied:
        raise SystemExit(f'ids from {BLOCK} are already used in {occupied}: import into the fresh baseline only')
    gp = '\n'.join(f"INSERT INTO global_property (property, property_value, uuid) VALUES ('{k}', '{v}', uuid()) "
                   f"ON DUPLICATE KEY UPDATE property_value = '{v}';" for k, v in GLOBAL_PROPERTIES.items())
    code, _, err = script(gp)
    if code:
        raise SystemExit(err)

    pending, last_error, passes = sorted(sql_of), {}, 0
    while pending:
        passes += 1
        sql = 'SET SESSION sql_mode = @@GLOBAL.sql_mode;\n' + '\n'.join(sql_of[i] for i in pending) + '\n'
        code, out, err = script(sql)
        failed = {int(m.group(2)): f'ERROR {m.group(1)}: {m.group(3).strip()}'
                  for m in re.finditer(r'ERROR (\d+) \(\w+\) at line (\d+): (.*)', err)}
        still = []
        for k, i in enumerate(pending):
            if k + 2 in failed:
                last_error[i] = failed[k + 2]
                still.append(i)
            else:
                last_error.pop(i, None)
        if len(still) == len(pending):
            break
        pending = still

    report, by = [], {}
    for i, (kind, t, rid, r, reason) in enumerate(statements):
        result = 'not loaded' if r is None else 'rejected' if i in last_error else 'loaded'
        report.append({'kind': kind, 'table': t, 'id': rid, 'result': result,
                       'reason': reason if r is None else last_error.get(i, '')})
        b = by.setdefault((kind, t), {'loaded': 0, 'rejected': 0, 'not loaded': 0})
        b[result] += 1
    with open(os.path.join(out_dir, 'load_report.csv'), 'w', newline='', encoding='utf-8') as fh:
        w = csv.DictWriter(fh, fieldnames=list(report[0]))
        w.writeheader()
        w.writerows(report)
    lines = [f'source: {os.path.basename(path)} ({name})', f'target database: {database()}',
             f'test day (generated day 0): {today}', f'ids renumbered per table from {BLOCK} (id_map.csv)',
             f'global properties set: {GLOBAL_PROPERTIES}', f'insert passes: {passes}']
    for kind in ('BRIDGE', 'context'):
        rs = [r for r in report if r['kind'] == kind]
        lines.append(f'{kind} rows: {len(rs)}, loaded {sum(r["result"] == "loaded" for r in rs)}, rejected '
                     f'{sum(r["result"] == "rejected" for r in rs)}, not loaded '
                     f'{sum(r["result"] == "not loaded" for r in rs)}')
    rejected = [f"{r['table']}:{r['id']} {r['reason'][:150]}" for r in report if r['result'] == 'rejected']
    if rejected:
        lines += ['', 'rejected rows:'] + [f'  {x}' for x in rejected]
    open(os.path.join(out_dir, 'load_summary.txt'), 'w', encoding='utf-8').write('\n'.join(lines) + '\n')
    print('\n'.join(lines), file=sys.stderr)
    print(json.dumps({'imported': name, 'test_day': str(today), 'rejected': len(rejected)}))
    if rejected:
        raise SystemExit(f'{name}: {len(rejected)} rejected rows (see {out_dir})')


if __name__ == '__main__':
    main()
