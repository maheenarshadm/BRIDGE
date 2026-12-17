"""Session steps of the test runs that have no screen ([setup]); called by run.js and run_api.py.

    python playwright_tests/session.py stop          stop OpenMRS (config.json openmrs_stop_cmd), wait until the login page is gone
    python playwright_tests/session.py reset P08     restore the fresh-installation baseline and import test database P08
                                          (OpenMRS must be stopped; see loader/load_test_db.py)
    python playwright_tests/session.py start         start OpenMRS (openmrs_start_cmd) and wait for the login page
    python playwright_tests/session.py rows          stdin: JSON list of SQL; stdout: JSON list of {columns, rows}

Each command prints one JSON line. Nothing here prints a password.
"""
import json
import os
import subprocess
import sys
import time
import urllib.error
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(os.path.dirname(HERE), 'loader'))
import load_test_db  # noqa: E402
common = load_test_db

CFG = common.config()
LOGIN = CFG['openmrs_url'].rstrip('/') + '/login.htm'


def up():
    try:
        return urllib.request.urlopen(LOGIN, timeout=5).status == 200
    except (urllib.error.URLError, OSError):
        return False


def shell(cmd):
    # no pipes: a server started by the command would inherit and keep them open
    subprocess.run(cmd, shell=True, stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)


def stop():
    if up():
        shell(CFG['openmrs_stop_cmd'])
        for _ in range(120):
            if not up():
                break
            time.sleep(1)
    print(json.dumps({'openmrs_running': up()}))


def start():
    t0 = time.time()
    shell(CFG['openmrs_start_cmd'])
    ok = False
    for _ in range(int(CFG.get('start_timeout_seconds', 600)) // 3):
        if up():
            ok = True
            break
        time.sleep(3)
    print(json.dumps({'started': ok, 'seconds': round(time.time() - t0)}))
    if not ok:
        sys.exit('OpenMRS did not come up (login page not reachable)')


def reset(name):
    if up():
        sys.exit('OpenMRS is running; stop it before the import')
    load_test_db.load(name)
    n = common.query("select count(*) from person_name where given_name = 'Bridge'")[0][0]
    print(json.dumps({'imported': name, 'bridge_person_names': int(n)}))


def rows():
    print(json.dumps([common.query_table(sql) for sql in json.load(sys.stdin)]))


if __name__ == '__main__':
    cmd = sys.argv[1]
    if cmd == 'stop':
        stop()
    elif cmd == 'start':
        start()
    elif cmd == 'reset':
        reset(sys.argv[2])
    elif cmd == 'rows':
        rows()
    else:
        sys.exit(f'unknown command {cmd}')
