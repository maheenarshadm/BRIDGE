"""API test cases for the rules that have no screen in the legacy UI (user decision 2026-12-16): OSU.R1-R4.

One session per database, as the UI runner: [setup] stop OpenMRS, restore the baseline and import the test database,
start OpenMRS; then
the case's REST calls; [setup] stop OpenMRS. The order is sent with POST /encounter carrying the order (POST /order
fails, defect D1 of the REST acceptance tests). The result is added to results/<db>/raw.json as one group, in the
format judge.py reads (steps, page text and messages, database rows before and after, log lines).

    python run_api.py            (all API cases)      python run_api.py P08   (one database)

The administrator login is read from config.json (or the environment variable named there) and never printed.
"""
import base64
import datetime
import json
import os
import subprocess
import sys
import urllib.error
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, os.path.join(ROOT, 'loader'))
import load_test_db as common  # noqa: E402

CFG = common.config()
PY = CFG.get('python') or sys.executable
BASE = CFG['openmrs_url'].rstrip('/') + '/ws/rest/v1'
LOGS = CFG.get('log_files') or []   # optional evidence
NOISE = ('warnMethodIsUnguarded', 'DeprecationAwareExtProperties', 'Rescanning TLDs', 'org.apache',
         'AutoCloseVisitsTask', 'Privileges required: Edit Visits', 'updateSearchIndexAsync')
USER, PW = common.admin_login()
AUTH = 'Basic ' + base64.b64encode(f'{USER}:{PW}'.encode()).decode()


def rest(method, path, body=None):
    req = urllib.request.Request(BASE + path, method=method, data=None if body is None else json.dumps(body).encode(),
                                 headers={'Authorization': AUTH, 'Content-Type': 'application/json',
                                          'Accept': 'application/json'})
    try:
        with urllib.request.urlopen(req, timeout=120) as r:
            return r.status, json.loads(r.read() or b'{}')
    except urllib.error.HTTPError as e:
        raw = e.read()
        try:
            return e.code, json.loads(raw)
        except ValueError:
            return e.code, {'raw': raw.decode('utf-8', 'replace')[:2000]}


def session(*args, stdin=None):
    p = subprocess.run([PY, os.path.join(HERE, 'session.py'), *args], input=stdin, capture_output=True, text=True)
    if p.returncode:
        raise SystemExit(f'session {args} failed: {p.stderr[-500:]}')
    return json.loads(p.stdout.strip().splitlines()[-1])


def log_sizes():
    return [os.path.getsize(f) if os.path.exists(f) else 0 for f in LOGS]


def log_since(off):
    out = []
    for f, o in zip(LOGS, off):
        if not os.path.exists(f):
            continue
        with open(f, encoding='utf-8', errors='replace') as fh:
            fh.seek(o)
            for line in fh.read().splitlines():
                if any(n in line for n in NOISE):
                    continue
                if 'WARN' in line or 'ERROR' in line or 'Exception' in line or 'org.openmrs.' in line:
                    out.append(f'{os.path.basename(f)}: {line.strip()[:300]}')
    return out[:60]


def one_value(sql):
    r = session('rows', stdin=json.dumps([sql]))[0]
    return r['rows'][0][0] if r.get('rows') else None


def stamp(d):
    return d.astimezone().strftime('%Y-%m-%dT%H:%M:%S.000%z')


def messages(status, body):
    """The messages of a REST error: the main message, field errors and global errors."""
    err = body.get('error') or {}
    out = []
    for fe in (err.get('fieldErrors') or {}).values():
        out += [x.get('message') for x in fe if x.get('message')]
    out += [x.get('message') for x in err.get('globalErrors') or [] if x.get('message')]
    if err.get('message'):
        out.append(err['message'])
    return out


def run_case(c, steps):
    t = c['target']
    n = len(steps)

    def step(text, fn):
        nonlocal n
        n += 1
        s = {'n': n, 'text': text, 'ok': True}
        steps.append(s)
        try:
            return fn()
        except Exception as e:  # noqa: BLE001
            s['ok'], s['error'] = False, str(e)[:300]
            raise

    def lookups():
        _, cs = rest('GET', '/caresetting?v=default')
        _, ot = rest('GET', '/ordertype?v=default&limit=100')
        care = next(x['uuid'] for x in cs['results'] if x['display'] == 'Outpatient')
        otype = next(x['uuid'] for x in ot['results'] if x['display'] == 'Test Order')
        return care, otype
    care, otype = step('[API, context] GET /caresetting and GET /ordertype: take OpenMRS\'s care setting '
                       '"Outpatient" and order type "Test Order".', lookups)

    def context():
        s, p = rest('POST', '/person', {'names': [{'givenName': 'Bridge', 'familyName': 'Orderer'}], 'gender': 'U'})
        assert s == 201, f'POST /person {s}'
        s, prov = rest('POST', '/provider', {'person': p['uuid'], 'identifier': f'BRIDGE-ORDERER-{c["tc"]}'})
        assert s == 201, f'POST /provider {s}'
        s, et = rest('POST', '/encountertype', {'name': f'BRIDGE context encounter type {c["tc"]}',
                                                'description': 'BRIDGE validation context'})
        assert s == 201, f'POST /encountertype {s}'
        return prov['uuid'], et['uuid']
    provider, etype = step('[API, context] POST /person and POST /provider (the orderer), POST /encountertype.',
                           context)
    patient = one_value(f'select uuid from person where person_id={t["patient"]}')
    concept = one_value(f'select uuid from concept where concept_id={t["concept"]}')
    test_day = datetime.datetime.now()
    order = {'type': 'testorder', 'patient': patient, 'concept': concept, 'orderer': provider, 'careSetting': care,
             'orderType': otype, 'urgency': t['urgency'], 'action': 'NEW'}
    sched = 'none'
    if t['scheduled_day'] is not None:
        d = (test_day + datetime.timedelta(days=t['scheduled_day'])).replace(hour=0, minute=0, second=0,
                                                                            microsecond=0)
        order['scheduledDate'] = stamp(d)
        sched = d.date().isoformat()
    body = {'patient': patient, 'encounterType': etype, 'encounterDatetime': stamp(test_day - datetime.timedelta(
        hours=1)), 'orders': [order]}
    resp = {}

    def send():
        resp['status'], resp['body'] = rest('POST', '/encounter', body)
    step(f'[API] POST /encounter for patient P{t.get("patient_gen", t["patient"])} with one test order: urgency {t["urgency"]}, scheduled '
         f'date {sched}.', send)
    step('Read the response: HTTP status and error messages.', lambda: None)
    return resp


def main():
    cases = [c for c in json.load(open(os.path.join(HERE, 'test_cases.json'), encoding='utf-8'))
             if c.get('api') and c['status'] == 'to run']
    dbs = sys.argv[1:] or sorted({c['db'] for c in cases})
    for db in dbs:
        mine = [c for c in cases if c['db'] == db]
        if not mine:
            continue
        print(f'== {db}: {len(mine)} API case(s)', flush=True)
        setup = [{'step': '[setup] stop OpenMRS', **session('stop')},
                 {'step': f'[setup] restore the baseline and import test database {db}', **session('reset', db)},
                 {'step': '[setup] start OpenMRS', **session('start')}]
        raw_path = os.path.join(ROOT, 'results', db, 'raw.json')
        raw = json.load(open(raw_path, encoding='utf-8')) if os.path.exists(raw_path) else {'db': db, 'groups': []}
        for c in mine:
            res = {'group': c['group'], 'tcs': [c['tc']], 'screen': c['screen'], 'api': True,
                   'started': datetime.datetime.now().isoformat(), 'setup': setup}
            res['db_before'] = session('rows', stdin=json.dumps(c['records']))
            off = log_sizes()
            steps = []
            try:
                r = run_case(c, steps)
                res['completed'] = True
                status, body = r['status'], r['body']
                msgs = messages(status, body)
                text = (f'HTTP {status}\n' + ('Order created\n' if status == 201 else '') + '\n'.join(msgs))
                res['response'] = {'status': status, 'messages': msgs}
                res['page'] = {'url': BASE + '/encounter', 'body': text, 'boxes': msgs, 'hidden': [], 'crash': False,
                               'stack': None}
            except Exception as e:  # noqa: BLE001
                res['completed'] = False
                res['error'] = str(e)[:400]
                res['page'] = {'url': BASE, 'body': '', 'boxes': [], 'hidden': [], 'crash': False, 'stack': None}
            res['db_after'] = session('rows', stdin=json.dumps(c['records']))
            res['log'] = log_since(off)
            res['steps'], res['shots'], res['alerts'], res['db_expect'] = steps, [], [], []
            raw['groups'] = [g for g in raw['groups'] if g['group'] != c['group']] + [res]
            print(f'{db} {c["group"]} {c["tc"]} ... {res.get("response", {}).get("status", res.get("error"))} '
                  f'{" | ".join(res["page"]["boxes"])[:200]}', flush=True)
        os.makedirs(os.path.dirname(raw_path), exist_ok=True)
        json.dump(raw, open(raw_path, 'w', encoding='utf-8'), indent=1)
        session('stop')


if __name__ == '__main__':
    main()
