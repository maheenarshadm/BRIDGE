"""Loads a jBilling test database (SQLite, made by make_context_db.py) into the PostgreSQL database of a
jBilling 3.0.1 installation that holds only the schema and jBilling's built-in system data, then saves the
result as a template database that the Playwright test scripts restore before each session.

    python load_into_jbilling.py <context.db> <snapshot_name> [--db jbilling_test] [--psql PATH]
                                 [--host localhost] [--user jbilling]

Example (DB-A):
    python load_into_jbilling.py jbilling_DB-A_with_context.db snap_a_arranged

jBilling must be stopped. Everything runs in one transaction: if any row fails, nothing is changed.
"""
import argparse, json, socket, sqlite3, subprocess, sys, tempfile, os


def jbilling_running(port=8080):
    s = socket.socket(); s.settimeout(2)
    try: return s.connect_ex(('localhost', port)) == 0
    finally: s.close()


def lit(v):
    if v is None: return 'NULL'
    if isinstance(v, (int, float)): return str(v)
    s = str(v)
    if any(ch in s for ch in '\\\r\n\t'):    # escaped literal: no raw line breaks in the script (psql may translate them)
        return "E'" + s.replace('\\', '\\\\').replace("'", "''").replace('\r', '\\r').replace('\n', '\\n').replace('\t', '\\t') + "'"
    return "'" + s.replace("'", "''") + "'"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('context_db'); ap.add_argument('snapshot')
    ap.add_argument('--db', default='jbilling_test'); ap.add_argument('--psql', default=os.environ.get('PSQL', 'psql.exe'))
    ap.add_argument('--host', default='localhost'); ap.add_argument('--user', default='jbilling')
    a = ap.parse_args()
    base = [a.psql, '-h', a.host, '-U', a.user, '-v', 'ON_ERROR_STOP=1']
    q = lambda db, sql: subprocess.run(base + ['-d', db, '-At', '-F', '\t', '-c', sql], check=True, capture_output=True, encoding='utf8').stdout

    if jbilling_running(): sys.exit('jBilling is running on port 8080; stop it first.')
    if q(a.db, 'select count(*) from base_user').strip() != '0':
        sys.exit(f'{a.db} already contains users; it must hold only the schema and the system data.')

    src = sqlite3.connect(a.context_db)
    tables = [r[0] for r in src.execute("select name from sqlite_master where type='table' and name not like '\\_%' escape '\\'")]

    # parents before children (foreign keys of the target database)
    fk = q(a.db, "select c.relname, p.relname from pg_constraint k join pg_class c on c.oid = k.conrelid "
                 "join pg_class p on p.oid = k.confrelid where k.contype = 'f' and c.relname <> p.relname")
    deps = {t.lower(): set() for t in tables}
    for line in fk.split('\n'):
        if line:
            c, p = line.split('\t')
            if c in deps and p in deps: deps[c].add(p)
    order, done = [], set()
    while len(order) < len(deps):
        ready = sorted(t for t in deps if t not in done and deps[t] <= done) or sorted(t for t in deps if t not in done)[:1]
        for t in ready: order.append(t); done.add(t)

    pk_info = q(a.db, "select tc.table_name, kcu.column_name from information_schema.table_constraints tc join "
                      "information_schema.key_column_usage kcu on tc.constraint_name = kcu.constraint_name and "
                      "tc.table_schema = kcu.table_schema where tc.constraint_type = 'PRIMARY KEY' and tc.table_schema = 'public' "
                      "order by tc.table_name, kcu.ordinal_position")
    pks = {}
    for line in pk_info.split('\n'):
        if line: t, c = line.split('\t'); pks.setdefault(t, []).append(c)
    pks.setdefault('jbilling_seqs', ['name'])

    sql, n = ['BEGIN;'], 0
    for t, k in src.execute('select table_name, pk from _DELETED_ROWS'):
        cols = pks.get(t); vals = json.loads(k)
        sql.append('DELETE FROM public.%s WHERE %s;' % (t, ' AND '.join('"%s" = %s' % (c, lit(v)) for c, v in zip(cols, vals))))
    for t in order:
        cur = src.execute('select * from "%s" order by rowid' % t.upper())
        cols = [d[0] for d in cur.description]
        rows = cur.fetchall()
        kc = pks.get(t)
        for r in rows:
            if kc:   # a built-in row with the same key (e.g. an id counter) is replaced by the new values
                sql.append('DELETE FROM public.%s WHERE %s;' % (t, ' AND '.join('"%s" = %s' % (c, lit(r[cols.index(c)])) for c in kc)))
            sql.append('INSERT INTO public.%s (%s) VALUES (%s);' % (t, ', '.join('"%s"' % c for c in cols), ', '.join(lit(v) for v in r)))
            n += 1
    sql.append('COMMIT;')

    with tempfile.NamedTemporaryFile('w', suffix='.sql', delete=False, encoding='utf8', newline='\n') as f:
        f.write('\n'.join(sql)); path = f.name
    try:
        r = subprocess.run(base + ['-d', a.db, '-q', '-f', path], capture_output=True, encoding='utf8')
        if r.returncode != 0: sys.exit('Load failed, nothing changed:\n' + r.stderr)
    finally:
        os.remove(path)
    print(f'{n} rows loaded into {a.db}')

    q('postgres', f'DROP DATABASE IF EXISTS {a.snapshot};')
    q('postgres', f'CREATE DATABASE {a.snapshot} WITH OWNER {a.user} TEMPLATE {a.db};')
    print(f'template database {a.snapshot} created from {a.db}')


if __name__ == '__main__':
    main()
