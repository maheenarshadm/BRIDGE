"""Attach the test plan environment database TP-A (TP-A.db) to a Spree that runs for the first time, so that
the Playwright test scripts in playwright/ can run against it.

  1. admin    Spree's first-run setup: the first admin account and an Admin API key (credentials saved to
              work/admin.json, git-ignored; never printed)
  2. load     the BRIDGE rows of TP-A.db into Spree's PostgreSQL database, ids and values as generated; the only
              conversions are column renames to Spree's names, day numbers to dates (day d = load date +
              (d - 100) days) and NOT NULL timestamps the generator left empty (work/load_report.csv)
  3. context  the context data of TP-A.db's CONTEXT_* tables, step by step as listed in CONTEXT_LOG
              (work/context_applied.csv)
  4. cases    work/testdata.json for the Playwright scripts: the 21 test cases of TEST_CASES with the order
              numbers and product codes Spree assigned
  5. storefront (optional) the store's publishable API key written to the storefront's .env.local, so that the
              storefront talks to this Spree (restart the storefront afterwards)

Requirements: Spree running (bin/dev or equivalent) on a database that has only Spree's seed data (no admin, no
orders); psql; Python 3.9+ (standard library only). Settings: config.json.

Usage:  python attach_db.py [config.json]
"""
import csv
import datetime as dt
import json
import os
import sqlite3
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from spree_api import Spree  # noqa: E402

TODAY_DAY = 100
BRIDGE_ORDER = ['SPREE_PROMOTIONS', 'SPREE_PROMOTION_ACTIONS', 'SPREE_PROMOTION_RULES', 'SPREE_ORDERS',
                'SPREE_LINE_ITEMS', 'SPREE_ORDER_PROMOTIONS', 'SPREE_CUSTOMER_GROUP_USERS', 'SPREE_DISCOUNTS']
RENAME = {  # BRIDGE (thesis schema snapshot) column -> Spree 835e1ed column
    ('spree_orders', 'user_id'): 'customer_id',
    ('spree_customer_group_users', 'user_id'): 'customer_id',
    ('spree_orders', 'promo_total'): 'discount_total',
    ('spree_orders', 'shipment_total'): 'delivery_total',
    ('spree_orders', 'item_count'): 'total_quantity',
    ('spree_orders', 'state_lock_version'): 'lock_version',
    ('spree_orders', 'special_instructions'): 'customer_note',
    ('spree_orders', 'shipment_state'): 'fulfillment_status',
    ('spree_orders', 'payment_state'): 'payment_status',
    ('spree_line_items', 'promo_total'): 'discount_total',
}
NOT_NULL_FILL = {('spree_customer_group_users', 'customer_type'): ("'Spree::Customer'", 'Spree.customer_class')}
CFG = {}
APPLIED = []


# ------------------------------------------------------------------------------------------- postgres
def psql(sql, check=True):
    pg = CFG['pg']
    env = dict(os.environ)
    if pg.get('password_env') and os.environ.get(pg['password_env']):
        env['PGPASSWORD'] = os.environ[pg['password_env']]
    p = subprocess.run([CFG['psql'], '-h', pg['host'], '-p', str(pg['port']), '-U', pg['user'], '-d',
                        pg['database'], '-At', '-v', 'ON_ERROR_STOP=1', '-c', sql],
                       capture_output=True, text=True, env=env)
    if p.returncode and check:
        raise RuntimeError(f'{sql[:200]} -> {p.stderr.strip()}')
    out = (p.stdout + p.stderr).strip()
    if p.returncode:
        err = [line for line in out.splitlines() if line.startswith('ERROR')]
        out = (err[0] if err else out).replace('ERROR:  ', '')
    return p.returncode, out


def q(sql):
    return psql(sql)[1]


def lit(v):
    if v is None:
        return 'NULL'
    if isinstance(v, (int, float)):
        return str(v)
    return "'" + str(v).replace("'", "''") + "'"


def applied(step, table, ids, what):
    APPLIED.append({'step': step, 'spree_table': table, 'ids': ids, 'applied': what})
    print(f'  {step:4} {table:34} {what[:90]}')


# ----------------------------------------------------------------------------------------------- load
def pg_columns(table):
    cols = {}
    for line in q(f"select column_name, data_type, is_nullable, coalesce(column_default,'') "
                  f"from information_schema.columns where table_name='{table}'").splitlines():
        name, dtype, nullable, default = line.split('|')
        cols[name] = {'type': dtype, 'nullable': nullable == 'YES', 'default': default}
    return cols


def day_to_ts(day, run_date):
    return f"(TIMESTAMP '{run_date:%Y-%m-%d %H:%M:%S}' + INTERVAL '{int(day) - TODAY_DAY} days')"


def build(table, row, cols, fill, run_date):
    values, conv, dropped, fills = {}, [], [], []
    for k in row.keys():
        v = row[k]
        if v is None:
            continue
        col = RENAME.get((table, k), k)
        if col not in cols:
            dropped.append(f'{k}={v!r}')
            continue
        if col != k:
            conv.append(f'{k}->{col}')
        if cols[col]['type'].startswith('timestamp') and isinstance(v, (int, float)):
            values[col] = day_to_ts(v, run_date)
            conv.append(f'{col}: day {v} -> load date {int(v) - TODAY_DAY:+d} days')
        else:
            values[col] = lit(v)
    if fill:
        for col, meta in cols.items():
            if col in values or meta['nullable'] or meta['default']:
                continue
            if (table, col) in NOT_NULL_FILL:
                values[col], why = NOT_NULL_FILL[(table, col)]
                fills.append(f'{col} := {values[col]} ({why})')
            elif col == 'updated_at' and 'created_at' in values:
                values[col] = values['created_at']
                fills.append(f'{col} := created_at')
            elif col in ('created_at', 'updated_at'):
                values[col] = day_to_ts(TODAY_DAY, run_date)
                fills.append(f'{col} := load date')
    return values, conv, dropped, fills


def insert_sql(table, values):
    return f'INSERT INTO {table} ({", ".join(values)}) VALUES ({", ".join(values.values())})'


def setval(table):
    psql(f"SELECT setval(pg_get_serial_sequence('{table}','id'), GREATEST((SELECT COALESCE(MAX(id),1) FROM {table}), "
         f"(SELECT last_value FROM {table}_id_seq)))")


def load(db, work, run_date):
    report = []
    for upper in BRIDGE_ORDER:
        table = upper.lower()
        cols = pg_columns(table)
        if not cols:
            raise RuntimeError(f'Spree database has no table {table}: wrong database or Spree version')
        for row in db.execute(f'SELECT * FROM {upper} ORDER BY id'):
            a_vals, conv, dropped, _ = build(table, row, cols, False, run_date)
            rc_a, msg_a = psql(f'BEGIN; {insert_sql(table, a_vals)}; ROLLBACK;', check=False)
            b_vals, _, _, fills = build(table, row, cols, True, run_date)
            rc_b, msg_b = psql(insert_sql(table, b_vals), check=False)
            report.append({'table': table, 'id': row['id'],
                           'as_generated': 'ok' if rc_a == 0 else 'rejected: ' + msg_a,
                           'loaded': 'ok' if rc_b == 0 else 'rejected: ' + msg_b,
                           'conversions': '; '.join(conv), 'not_null_fills': '; '.join(fills),
                           'dropped_non_null': '; '.join(dropped)})
    for upper in BRIDGE_ORDER:
        setval(upper.lower())
    with open(os.path.join(work, 'load_report.csv'), 'w', newline='', encoding='utf-8') as f:
        w = csv.DictWriter(f, fieldnames=list(report[0]))
        w.writeheader()
        w.writerows(report)
    rejected = [r for r in report if r['loaded'] != 'ok']
    print(f'  load: {len(report)} BRIDGE rows, {len(report) - len(rejected)} inserted; rejected: '
          + (', '.join(sorted({r["table"] for r in rejected})) or 'none'))
    return {'rows': len(report), 'inserted': len(report) - len(rejected),
            'rejected': [f"{r['table']} {r['id']}: {r['loaded'][:120]}" for r in rejected]}


# -------------------------------------------------------------------------------------------- context
def context(db, sp, info):
    store_id = q('SELECT id FROM spree_stores ORDER BY id LIMIT 1')
    rows = lambda t: [dict(r) for r in db.execute(f'SELECT * FROM {t}')]  # noqa: E731

    cust = rows('CONTEXT_SPREE_CUSTOMERS')                                                          # C1
    for c in cust:
        q(f"INSERT INTO spree_customers (id, email, accepts_email_marketing, created_at, updated_at) VALUES "
          f"({c['id']}, {lit(c['email'])}, false, now(), now()) ON CONFLICT (id) DO NOTHING")
    q("SELECT setval('spree_customers_id_seq', GREATEST((SELECT MAX(id) FROM spree_customers), "
      "(SELECT last_value FROM spree_customers_id_seq)))")
    applied('C1', 'spree_customers', ','.join(str(c['id']) for c in cust), 'new customer rows (id, email)')

    ords = rows('CONTEXT_SPREE_ORDERS')                                                             # C2, C2b
    for o in ords:
        status = f", status={lit(o['status'])}" if o['status'] else ''
        q(f"UPDATE spree_orders SET store_id={store_id}, currency={lit(o['currency'])}, number={lit(o['number'])}"
          f"{status} WHERE id={o['id']}")
    applied('C2', 'spree_orders', f'all {len(ords)}', f'store {store_id}, currency, number B<id>; '
            f'status placed on {sum(1 for o in ords if o["status"])} completed orders')

    pros = rows('CONTEXT_SPREE_PROMOTIONS')                                                         # C3
    for p in pros:
        q(f"UPDATE spree_promotions SET store_id={store_id}, name={lit(p['name'])}, code={lit(p['code'])} "
          f"WHERE id={p['id']}")
        q(f"INSERT INTO spree_promotions_stores (promotion_id, store_id, created_at, updated_at) SELECT {p['id']}, "
          f"{store_id}, now(), now() WHERE NOT EXISTS (SELECT 1 FROM spree_promotions_stores WHERE "
          f"promotion_id={p['id']} AND store_id={store_id})")
    applied('C3', 'spree_promotions', f'all {len(pros)}', 'store link, name, code bridge<id>')

    acts, new = rows('CONTEXT_SPREE_PROMOTION_ACTIONS'), []                                          # C4, C4b
    for a in acts:
        if a['id'] is not None:
            q(f"UPDATE spree_promotion_actions SET type={lit(a['type'])}, created_at=COALESCE(created_at, now()), "
              f"updated_at=COALESCE(updated_at, now()) WHERE id={a['id']}")
            aid = a['id']
        else:
            aid = int(q(f"INSERT INTO spree_promotion_actions (promotion_id, type, created_at, updated_at) VALUES "
                        f"({a['promotion_id']}, {lit(a['type'])}, now(), now()) RETURNING id").split()[0])
            new.append(aid)
        prefs = '---\n' + ''.join(f':{k}: {v}\n' for k, v in json.loads(a['calculator_preferences']).items())
        q(f"INSERT INTO spree_calculators (type, calculable_type, calculable_id, preferences, created_at, updated_at) "
          f"SELECT {lit(a['calculator_type'])}, 'Spree::PromotionAction', {aid}, $${prefs}$$, now(), now() WHERE NOT "
          f"EXISTS (SELECT 1 FROM spree_calculators WHERE calculable_type='Spree::PromotionAction' AND "
          f"calculable_id={aid})")
    applied('C4', 'spree_promotion_actions', f'{len(acts) - len(new)} generated, new {new}',
            'type CreateAdjustment; flat 10% calculator on every action')

    dis = {r['id']: r for r in rows('CONTEXT_SPREE_DISCOUNTS')}                                      # C5, C5b
    gen = db.execute('SELECT * FROM SPREE_DISCOUNTS ORDER BY id')
    names = [d[0] for d in gen.description]
    for r in gen.fetchall():
        d = {k: v for k, v in zip(names, r) if v is not None}
        d['amount'] = dis[d['id']]['amount']
        q(f"INSERT INTO spree_discounts ({', '.join(d)}, created_at, updated_at) VALUES "
          f"({', '.join(lit(v) for v in d.values())}, now(), now()) ON CONFLICT (id) DO NOTHING")
    setval('spree_discounts')
    applied('C5', 'spree_discounts', f'all {len(dis)}', 'generated rows with the context amount (<= 0) and timestamps')

    for r in rows('CONTEXT_SPREE_PROMOTION_RULES'):                                                  # C6b
        q(f"INSERT INTO spree_promotion_rules (promotion_id, type, created_at, updated_at) VALUES "
          f"({r['promotion_id']}, {lit(r['type'])}, now(), now())")
        applied('C6b', 'spree_promotion_rules', str(r['promotion_id']), r['type'])

    coupons = {}
    for t in rows('CONTEXT_TEST_PROMOTIONS'):                                                        # C6
        prefs = json.loads(t['calculator_preferences'])
        sp.promotion(rules=[{'type': t['rule_type']}] if t['rule_type'] else [],
                     calculator={'type': t['calculator_type'], 'preferences': prefs}, code=t['code'])
        coupons[t['code']] = t
        applied('C6', 'spree_promotions', t['code'], f"{t['rule_type'] or 'no rule'}, {t['calculator_type']} {prefs}")

    products = {float(p['price']): p for p in rows('CONTEXT_PRODUCTS')}                              # C7
    first = min(products.values(), key=lambda p: p['position'])
    sp.product(float(first['price']), stock=first['stock'])
    store_slug = q(f"SELECT slug FROM spree_products WHERE id=(SELECT product_id FROM spree_variants WHERE sku LIKE "
                   f"'AT-{sp.run_id}%' ORDER BY id LIMIT 1)")
    applied('C7', 'spree_products', store_slug, f"storefront product {float(first['price']):.2f} USD")

    for r in rows('CONTEXT_REOPENED_ORDERS'):                                                         # C8
        q(f"UPDATE spree_orders SET completed_at={lit(r['completed_at'])}, status={lit(r['status'])} WHERE id={r['id']}")
        applied('C8', 'spree_orders', str(r['id']), 'reopened as a draft (completed_at NULL)')

    for r in rows('CONTEXT_SPREE_LINE_ITEMS'):                                                       # C9
        _, o = sp.admin('GET', f'/orders?q[number_eq]=B{r["order_id"]}', expect=200)
        match = [x for x in o.get('data') or [] if x.get('number') == f'B{r["order_id"]}']
        if not match:
            raise RuntimeError(f'order B{r["order_id"]} not visible through the Admin API')
        v = sp.product(float(r['product_price']))['variant_id']
        st, _ = sp.admin('POST', f'/orders/{match[0]["id"]}/items', {'variant_id': v, 'quantity': r['quantity']})
        applied('C9', 'spree_line_items', f'B{r["order_id"]}', f"{r['quantity']} x {float(r['product_price']):.2f} "
                f'(HTTP {st})')

    vts_orders = {}
    pl = rows('CONTEXT_PRICE_LIST')                                                                  # C10
    if pl:
        pl = pl[0]
        customer = sp.customer('fevts')
        gid = sp.customer_group(pl['customer_group'], [customer['id']])
        prod = sp.product(float(pl['product_price']))
        cat = sp.catalog('volume', group_id=gid, base_pct=str(pl['price_adjustment_percentage']),
                         tiers=json.loads(pl['tiers']))
        sp.admin('POST', f'/catalogs/{cat["id"]}/products', {'product_ids': [prod['product_id']]}, expect=(200, 201))
        sp.admin('PATCH', f'/catalogs/{cat["id"]}/activate', {}, expect=(200, 201))
        price = f"{float(pl['product_price']):.2f}".replace('.', '_')
        variant = int(q(f"SELECT id FROM spree_variants WHERE sku LIKE 'AT-{sp.run_id}%' AND sku LIKE '%-{price}' "
                        f"ORDER BY id DESC LIMIT 1"))
        for r in rows('CONTEXT_VTS_LINE_ITEMS'):
            _, o = sp.admin('POST', '/orders', {'customer_id': customer['id']}, expect=(200, 201))
            raw = int(q(f"SELECT id FROM spree_orders WHERE number={lit(o['number'])}"))
            q(f"UPDATE spree_line_items SET order_id={raw}, variant_id={variant}, "
              f"currency={lit(r['currency'])}, price_source={lit(r['price_source'])} WHERE id={r['line_item_id']}")
            vts_orders[r['line_item_id']] = (o['number'], customer['email'])
        applied('C10', 'spree_line_items + catalog', ','.join(map(str, vts_orders)),
                f"group {pl['customer_group']}, price list {pl['price_adjustment_percentage']}%, tiers "
                f"{pl['tiers']}, draft orders {[v[0] for v in vts_orders.values()]}")
    return store_id, store_slug, vts_orders


def write_storefront_env(path, api_url, pk):
    lines = open(path, encoding='utf-8').read().splitlines() if os.path.exists(path) else [
        'NEXT_PUBLIC_DEFAULT_COUNTRY=us', 'NEXT_PUBLIC_DEFAULT_LOCALE=en']
    want = {'SPREE_API_URL': api_url, 'SPREE_PUBLISHABLE_KEY': pk,
            'NEXT_PUBLIC_SITE_URL': CFG['storefront_url'].split('/us/')[0]}
    out = [ln for ln in lines if ln.split('=', 1)[0] not in want] + [f'{k}={v}' for k, v in want.items()]
    with open(path, 'w', encoding='utf-8', newline='\n') as f:
        f.write('\n'.join(out) + '\n')


def main(cfg_path):
    CFG.update(json.load(open(cfg_path, encoding='utf-8')))
    work = os.path.join(HERE, 'work')
    os.makedirs(work, exist_ok=True)
    if os.path.exists(os.path.join(work, 'testdata.json')):
        raise SystemExit('work/testdata.json exists: TP-A was already attached. Start again from a fresh Spree '
                         'database and delete work/ first.')
    db = sqlite3.connect(os.path.join(HERE, 'TP-A.db'))
    db.row_factory = sqlite3.Row
    info = {r['key']: r['value'] for r in db.execute('SELECT * FROM PACKAGE_INFO')}
    run_date = dt.datetime.now().replace(hour=12, minute=0, second=0, microsecond=0)
    if q("SELECT COUNT(*) FROM spree_orders") != '0':
        raise SystemExit('the Spree database already has orders: attach TP-A to a Spree that runs for the first time')

    print('1. admin (first-run setup)')
    cred = CFG['credentials_file']
    cred = cred if os.path.isabs(cred) else os.path.join(HERE, cred)
    sp = Spree(CFG['spree_url'], cred, work, info['run_id'], CFG.get('setup_token_command'))
    sp.bootstrap()
    print('2. load BRIDGE rows')
    load_summary = load(db, work, run_date)
    print('3. context data')
    store_id, store_slug, vts_orders = context(db, sp, info)

    print('4. test cases')
    cases = []
    for r in db.execute('SELECT case_json FROM TEST_CASES ORDER BY test_case'):
        c = json.loads(r['case_json'])
        if c['decision'] == 'CGE' and c.get('order_number'):
            price = f"{float(c['add_price']):.2f}"
            c['add_sku'] = q(f"SELECT sku FROM spree_variants WHERE sku LIKE 'AT-{sp.run_id}%' AND sku LIKE "
                             f"'%-{price.replace('.', '_')}' ORDER BY id LIMIT 1")
        if c['decision'] == 'VTS':
            c['order_number'], c['customer_email'] = vts_orders[c['subject']]
        cases.append(c)
    td = {'rep': 'TP-A', 'run_date_for_day_100': run_date.isoformat(), 'store_id': store_id,
          'store_product_slug': store_slug, 'store_item_price': float(info['store_item_price']),
          'vts_price': float(info['vts_price']), 'base_percent': float(info['base_percent']),
          'list_percent': float(info['list_percent']),
          'reopened': [dict(r) for r in db.execute('SELECT id AS "order" FROM CONTEXT_REOPENED_ORDERS')],
          'load_summary': load_summary, 'cases': cases}
    with open(os.path.join(work, 'testdata.json'), 'w', encoding='utf-8') as f:
        json.dump(td, f, indent=2, default=str)
    with open(os.path.join(work, 'context_applied.csv'), 'w', newline='', encoding='utf-8') as f:
        w = csv.DictWriter(f, fieldnames=list(APPLIED[0]))
        w.writeheader()
        w.writerows(APPLIED)
    print(f'  {len(cases)} test cases -> work/testdata.json')

    if CFG.get('storefront_env_file'):
        write_storefront_env(CFG['storefront_env_file'], CFG['spree_url'], sp.pk)
        print('5. storefront: publishable key written to', CFG['storefront_env_file'],
              '(restart the storefront if it is running)')
    print('TP-A attached. Next: start the admin dashboard and the storefront, then run playwright/run_all.mjs')


if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, 'config.json'))
