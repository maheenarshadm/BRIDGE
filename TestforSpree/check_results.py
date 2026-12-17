"""Verdicts for a Playwright run on TP-A: compares what Spree showed (results/<timestamp>/observations.json) with the
expected DMN output of each test case (work/testdata.json), and checks that the BRIDGE values in Spree's database are
still the generated ones.

Status: PASS = Spree shows the expected result; FAIL = a different result. A run where Spree reaches the expected
result but shows a different message (verdict PARTIAL in the judge below) is reported as PASS with an observation.

Usage:  python check_results.py [results/<timestamp>]     (default: the latest run)
"""
import csv
import json
import os
import re
import sqlite3
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import attach_db  # noqa: E402  (psql settings and helpers)

TODAY_DAY = 100


def q(sql):
    return attach_db.q(sql)


def money(s):
    m = re.search(r'-?\$?(-?[\d,]+\.\d{2})', s or '')
    return abs(float(m.group(1).replace(',', ''))) if m else None


def r2(x):
    return round(float(x) + 1e-9, 2)


# ------------------------------------------------------------------------------------------- inputs
CHECKS = [  # (generated table, spree table, [(generated column, spree column, kind)])
    ('SPREE_ORDERS', 'spree_orders', [('user_id', 'customer_id', 'id'), ('email', 'email', 'text'),
                                      ('completed_at', 'completed_at', 'day'), ('item_total', 'item_total', 'num')]),
    ('SPREE_PROMOTIONS', 'spree_promotions', [('starts_at', 'starts_at', 'day'), ('expires_at', 'expires_at', 'day'),
                                              ('usage_limit', 'usage_limit', 'id')]),
    ('SPREE_LINE_ITEMS', 'spree_line_items', [('quantity', 'quantity', 'id')]),
    ('SPREE_DISCOUNTS', 'spree_discounts', [('order_id', 'order_id', 'id'),
                                            ('promotion_action_id', 'promotion_action_id', 'id')]),
    ('SPREE_PROMOTION_ACTIONS', 'spree_promotion_actions', [('promotion_id', 'promotion_id', 'id')]),
    ('SPREE_PROMOTION_RULES', 'spree_promotion_rules', [('promotion_id', 'promotion_id', 'id'), ('type', 'type', 'text')]),
    ('SPREE_ORDER_PROMOTIONS', 'spree_order_promotions', [('order_id', 'order_id', 'id'),
                                                          ('promotion_id', 'promotion_id', 'id')]),
    ('SPREE_CUSTOMER_GROUP_USERS', 'spree_customer_group_users', [('customer_group_id', 'customer_group_id', 'id'),
                                                                  ('user_id', 'customer_id', 'id')]),
]


def check_inputs(gen, run_date):
    checked, mismatches = 0, []
    for gtab, stab, cols in CHECKS:
        for row in gen.execute(f'SELECT * FROM {gtab} ORDER BY id'):
            sel = []
            for _, scol, kind in cols:
                if kind == 'day':
                    sel.append(f"COALESCE(ROUND(EXTRACT(EPOCH FROM ({scol} - TIMESTAMP '{run_date}'))/86400)::text, 'NULL')")
                else:
                    sel.append(f"COALESCE({scol}::text, 'NULL')")
            got = q(f"SELECT {' || chr(31) || '.join(sel)} FROM {stab} WHERE id={row['id']}")
            if not got:
                mismatches.append(f'{stab} {row["id"]}: row missing')
                continue
            vals = got.split(chr(31))
            for (gcol, scol, kind), v in zip(cols, vals):
                g = row[gcol]
                checked += 1
                if kind == 'day':
                    want = 'NULL' if g is None else str(int(g) - TODAY_DAY)
                elif kind == 'num':
                    want = 'NULL' if g is None else f'{float(g):.2f}'
                    v = 'NULL' if v == 'NULL' else f'{float(v):.2f}'
                else:
                    want = 'NULL' if g is None else str(g)
                if v != want:
                    mismatches.append(f'{stab} {row["id"]} {scol}: generated {want}, in Spree {v}')
    return checked, mismatches


# ----------------------------------------------------------------------------------------- verdicts
def judge(case, obs, td):
    code, exp = case['decision'], case['dmn_expected']
    if obs is None:
        return 'ERROR', 'not run'
    if obs.get('error'):
        return 'ERROR', obs['error'][:200]
    o = obs.get('observed') or {}
    api_5xx = [a for a in obs.get('api', []) if a['status'] >= 500]
    if api_5xx:
        return 'BLOCKED', f'Spree answered {api_5xx[0]["status"]} on {api_5xx[0]["path"]}'

    if obs['front_end'] == 'dashboard' and code in ('FOE', 'OUP', 'TPD'):
        item = float(case['inputs'].get('orderAmount') or 0) if code == 'TPD' else None
        if o.get('dialog_outcome') == 'error':
            seen, applied, amount = f'refused: "{o.get("dialog_error")}"', False, 0.0
            if 'better deal' in (o.get('dialog_error') or '').lower():
                return 'MASKED', seen + ' (a promotion already on the order gives a bigger discount)'
        else:
            amount = sum(money(r['amount']) or 0 for r in o.get('coupon_rows', []))
            applied = amount > 0
            seen = (f'applied: discount row "{o["coupon_rows"][0]["description"]}" {o["coupon_rows"][0]["amount"]}'
                    if applied else f'accepted but no discount ("{o.get("discount_code_block")}")')
        if code == 'TPD':
            want = r2(item * float(exp) / 100)
            ok = applied and abs(amount - want) < 0.005
            return ('PASS' if ok else 'FAIL'), f'{seen}; DMN: {exp:g}% of {item:.2f} = {want:.2f}'
        total = float(case.get('order_item_total') or 0)
        want = r2(total * 0.10)
        if exp is True:
            ok = applied and abs(amount - want) < 0.005
            return ('PASS' if ok else 'FAIL'), f'{seen}; DMN: eligible (10% of {total:.2f} = {want:.2f})'
        return ('PASS' if not applied else 'FAIL'), f'{seen}; DMN: not eligible'

    if obs['front_end'] == 'storefront':
        chip, panel = o.get('applied_chip'), o.get('coupon_panel') or ''
        msg = panel.replace('Apply', '').strip()
        applied = o.get('outcome') == 'applied'
        amount = money(chip) if chip else 0.0
        log = '; '.join(o.get('server_log') or [])
        want_disc = r2(td['store_item_price'] * 0.10)
        if applied:
            seen = f'applied: "{chip}" (Spree: {log})'
        elif msg:
            seen = f'refused: "{msg}" (Spree: {log})'
        else:
            seen = f'not applied, no message; total unchanged "{o.get("summary")}" (Spree: {log})'
        if code == 'TAV':
            if exp == 'ACTIVE':
                ok = applied and abs(amount - want_disc) < 0.005
                return ('PASS' if ok else 'FAIL'), f'{seen}; DMN: ACTIVE'
            if applied:
                return 'FAIL', f'{seen}; DMN: {exp}'
            if exp == 'EXPIRED':
                return ('PASS' if 'expired' in msg.lower() else 'PARTIAL'), f'{seen}; DMN: EXPIRED'
            good = 'start' in msg.lower() or 'not yet' in msg.lower()
            return ('PASS' if good else 'PARTIAL'), f'{seen}; DMN: NOT_YET_STARTED' + (
                '' if good else ' (refused, but Spree\'s message says "expired", not "not yet started")')
        if code == 'ULE':
            tav = case.get('tav_status')
            if not applied and tav and tav != 'ACTIVE' and 'expired' in msg.lower():
                return 'MASKED', f'{seen}; DMN Temporal Availability gives {tav}: refused on dates first'
            if exp is False:
                ok = applied and abs(amount - want_disc) < 0.005
                return ('PASS' if ok else 'FAIL'), f'{seen}; DMN: limit not exceeded'
            if applied:
                return 'FAIL', f'{seen}; DMN: limit exceeded'
            return ('PASS' if 'limit' in msg.lower() else 'PARTIAL'), f'{seen}; DMN: limit exceeded'
        if code == 'CGE':
            if exp is False:
                return ('PASS' if not applied else 'FAIL'), f'{seen}; DMN: not eligible'
            return ('PASS' if applied else 'FAIL'), f'{seen}; DMN: eligible'

    if code == 'CGE':  # dashboard, generated order-promotion link
        promo = money(o.get('promotions_line'))
        seen = (f'after saving the order, Summary shows "{o.get("promotions_line")}" from the linked promotion'
                if promo else 'after saving the order, no promotion discount')
        if exp is False:
            return ('PASS' if not promo else 'FAIL'), f'{seen}; DMN: not eligible'
        return ('PASS' if promo else 'FAIL'), f'{seen}; DMN: eligible'

    if code == 'VTS':
        m = re.search(r'\$([\d,.]+) × (\d+)', o.get('item_line') or '')
        if not m:
            return 'ERROR', f'unit price not read: "{o.get("item_line")}"'
        price, qty = float(m.group(1).replace(',', '')), int(m.group(2))
        want = r2(td['vts_price'] * (1 + float(exp) / 100))
        ok = abs(price - want) < 0.005 and qty == int(case['inputs']['purchaseQuantity'])
        before = (obs.get('before') or {}).get('item_line')
        return ('PASS' if ok else 'FAIL'), (f'before "{before}", after reset "{o.get("item_line")}"; DMN: '
                                            f'{exp:g}% of {td["vts_price"]:.2f} = {want:.2f}')
    return 'ERROR', 'no judge for this case'


def main(run_dir=None):
    attach_db.CFG.update(json.load(open(os.path.join(HERE, 'config.json'), encoding='utf-8')))
    td = json.load(open(os.path.join(HERE, 'work', 'testdata.json'), encoding='utf-8'))
    rdir = os.path.join(HERE, 'results')
    run_dir = run_dir or os.path.join(rdir, sorted(d for d in os.listdir(rdir)
                                                   if os.path.exists(os.path.join(rdir, d, 'observations.json')))[-1])
    obs = {r['id']: r for r in json.load(open(os.path.join(run_dir, 'observations.json'), encoding='utf-8'))['results']}
    gen = sqlite3.connect(os.path.join(HERE, 'TP-A.db'))
    gen.row_factory = sqlite3.Row
    run_date = td['run_date_for_day_100'].replace('T', ' ')

    # orders reopened as context (C8) get their generated completion back before the input check
    for r in td.get('reopened', []):
        o = gen.execute('SELECT completed_at FROM SPREE_ORDERS WHERE id=?', (r['order'],)).fetchone()
        st = gen.execute('SELECT status FROM CONTEXT_SPREE_ORDERS WHERE id=?', (r['order'],)).fetchone()
        q(f"UPDATE spree_orders SET completed_at=(TIMESTAMP '{run_date}' + INTERVAL '{int(o[0]) - TODAY_DAY} days'), "
          f"status='{st[0]}' WHERE id={r['order']}")
    checked, mismatches = check_inputs(gen, run_date)

    rows = []
    for c in sorted(td['cases'], key=lambda c: c['test_case']):
        o = obs.get(c['id'])
        verdict, detail = judge(c, o, td)
        observation = ''
        if verdict == 'PARTIAL':
            verdict, observation = 'PASS', 'expected result reached; message wording differs (see detail)'
        rows.append({'test_case': c['test_case'], 'rule': f"{c['decision']}.R{c['rule']}", 'id': c['id'],
                     'front_end': c['front_end'], 'expected': json.dumps(c['dmn_expected']), 'status': verdict,
                     'observation': observation, 'detail': detail,
                     'evidence': ' '.join(o.get('evidence', [])) if o else ''})
    with open(os.path.join(run_dir, 'results.csv'), 'w', newline='', encoding='utf-8') as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0]))
        w.writeheader()
        w.writerows(rows)
    summary = {'run': os.path.basename(run_dir), 'test_cases': len(rows),
               'status': {s: sum(r['status'] == s for r in rows) for s in sorted({r['status'] for r in rows})},
               'bridge_values_checked': checked, 'bridge_values_changed': mismatches}
    with open(os.path.join(run_dir, 'summary.json'), 'w', encoding='utf-8') as f:
        json.dump(summary, f, indent=2)
    for r in rows:
        print(f"{r['test_case']}  {r['rule']:7} {r['status']:7} {r['detail'][:150]}")
    print(json.dumps(summary, indent=2))


if __name__ == '__main__':
    main(*sys.argv[1:])
