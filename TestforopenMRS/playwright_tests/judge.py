"""Step 5/6: judges every case from the recorded evidence (results/<db>/raw.json) -> results/results.json,
results/results_table.csv and results/summary.txt.

Two verdicts per case (as for jBilling):
  Decision  MATCH          the application took the decision of the case rule: the rule's message is shown (rule
                           with a rejection) or absent after the check was reached (rule without one), and the
                           stored row agrees where the rule has a stored outcome
            MISMATCH       the check was reached and the application decided otherwise
            INCONCLUSIVE   the check of the rule was not reached (another check stopped the save first, crash,
                           or a step could not be done)
            NOT EXECUTED   no generated input / no screen
  Workflow  SUCCESS              the screen saved the record
            EXPECTED REJECTION   the screen refused the save with the message of the case rule
            REJECTED BY OTHER CHECK  the screen refused the save with other messages only
            FAILURE              error page (application crash) or a step that could not be done
            NOT EXECUTED
Verdict (procedure Step 5): PASS = Decision MATCH, FAIL = MISMATCH, BLOCKED = INCONCLUSIVE.
Agreement = PASS / executed cases.
"""
import csv
import json
import os
import re

HERE = os.path.dirname(os.path.abspath(__file__))
RES = os.path.join(os.path.dirname(HERE), 'results')
SAVED = {'person': 'Person saved', 'patient': 'Patient saved', 'patient_dup': 'Patient saved', 'api_order': 'Order created', 'concept': 'Concept saved successfully',
         'obs_add': 'Observation saved', 'obs_edit': 'Observation saved'}
GENERIC = {'Please fix all errors and try again.', 'Cannot save concept'}


def found(item, text):
    if item.startswith('any:'):
        return any(x in text for x in item[4:].split('|'))
    return item in text


def messages(r):
    """Error / info messages the page or the alert showed (without the generic header)."""
    out = []
    for b in r['page'].get('boxes', []):
        for line in b.splitlines():
            line = line.strip()
            if line.startswith('The full stacktrace for this error'):
                continue
            # error box of a refused screen call: keep its validation reason word for word
            m = re.match(r"A javascript error has occurred: .* failed to validate with reason: (.*)$", line)
            if m:
                line = 'A javascript error has occurred: ... failed to validate with reason: ' + m.group(1)
            if line and line not in GENERIC and line not in out and len(line) < 300:
                out.append(line)
    for a in r.get('alerts', []):
        out.append('alert: ' + ' '.join(a.split())[:400])
    return out


def diff_rows(before, after):
    """Changed / added rows per query, as short text."""
    out = []
    for b, a in zip(before, after):
        if 'rows' not in b or 'rows' not in a:
            continue
        cols = a['columns']
        bk = {tuple(x[:1]): x for x in b['rows']}
        for row in a['rows']:
            old = bk.get(tuple(row[:1]))
            if old is None:
                out.append('added ' + ', '.join(f'{c}={v}' for c, v in zip(cols, row) if v is not None))
            elif old != row:
                ch = [f'{c}: {o} -> {n}' for c, o, n in zip(cols, old, row) if o != n]
                out.append(f'{cols[0]} {row[0]} changed ' + '; '.join(ch))
    return out


def judge_case(c, r):
    text = r['page']['body'] + '\n' + '\n'.join(r.get('alerts', []))
    msgs = messages(r)
    failed = [s for s in r['steps'] if not s['ok']]
    crash = r['page'].get('crash')
    saved = (SAVED.get(c['screen']) in text) if c['screen'] != 'program' else \
        (r.get('extra', {}).get('outcome') == 'reload' and not r.get('alerts'))
    pres = [p for p in c['present'] if found(p, text)]
    # user decision 2026-12-16 (OVR.R4): a refused save whose rule message the page writes into a hidden row is the
    # rule's decision; the hidden message is recorded as an observation (message quality), not as a failure
    hidden_txt = '\n'.join(h['text'] for h in r['page'].get('hidden', []))
    hidden_pres = [p for p in c['present'] if p not in pres and not saved and found(p, hidden_txt)]
    pres += hidden_pres
    abs_hit = [a for a in c['absent'] if found(a, text)]
    alts = c['reached'] if c['reached'] and isinstance(c['reached'][0], list) else [c['reached']]
    reached, why_not = False, ''
    for alt in alts:
        ok, why = True, ''
        for item in alt:
            if item == 'dwr':
                if r.get('extra', {}).get('outcome') not in ('alert', 'reload', 'error box') and not any(
                        'failed to validate' in m for m in msgs):
                    ok, why = False, 'the Save call did not return'
            elif item.startswith('not:'):
                if item[4:] in text:
                    ok, why = False, f'"{item[4:]}" stopped the check before the check of this rule'
        pos = [x for x in alt if x != 'dwr' and not x.startswith('not:')]
        if ok and pos and not any(x in text for x in pos):
            ok, why = False, 'the check of the rule is not reached: ' + ('; '.join(msgs) or 'no message')
        if ok:
            reached = True
            break
        why_not = why_not or why
    dbx = [d for d in r.get('db_expect', []) if d['tc'] == c['tc']]
    db_ok = all(str(d.get('actual')) == str(d['equals']) for d in dbx)
    if crash:
        decision, workflow = 'INCONCLUSIVE', 'FAILURE'
        why = 'error page: ' + '; '.join((r['page'].get('stack') or {}).get('exceptions', [])[:1])
    elif failed or not r.get('completed'):
        decision, workflow = 'INCONCLUSIVE', 'FAILURE'
        why = f'step {failed[0]["n"]} could not be done: {failed[0]["error"]}' if failed else r.get('error', '')
    elif not reached and not pres:
        decision, workflow = 'INCONCLUSIVE', 'SUCCESS' if saved else 'REJECTED BY OTHER CHECK'
        why = why_not
    else:
        ok = len(pres) == len(c['present']) and not abs_hit and db_ok
        decision = 'MATCH' if ok else 'MISMATCH'
        if saved:
            workflow = 'SUCCESS'
        elif c['present'] and pres:
            workflow = 'EXPECTED REJECTION'
        else:
            workflow = 'REJECTED BY OTHER CHECK'
        why = ''
        if not ok:
            parts = []
            if len(pres) < len(c['present']):
                parts.append('expected message not shown: ' + '; '.join(p for p in c['present'] if p not in pres))
            if abs_hit:
                parts.append('message of another outcome shown: ' + '; '.join(abs_hit))
            for d in dbx:
                if str(d.get('actual')) != str(d['equals']):
                    parts.append(f'stored {d.get("actual")} instead of {d["equals"]}')
            hid = [h for h in r['page'].get('hidden', []) if any(x in h['text'] for x in c['present'])]
            if hid:
                parts.append('the page has it only in a hidden row: ' + '; '.join(f'{h["row"]}: "{h["text"]}"'
                                                                                 for h in hid))
            why = '; '.join(parts)
    if hidden_pres and decision == 'MATCH':
        why = 'observation: the page shows the rule message only in a hidden row: ' + '; '.join(hidden_pres)
    return {'decision': decision, 'workflow': workflow, 'why': why, 'messages': msgs, 'saved': saved,
            'present_found': pres, 'absent_found': abs_hit, 'db_expect': dbx,
            'db_changes': diff_rows(r.get('db_before', []), r.get('db_after', [])),
            'log': r.get('log', []), 'stack': r['page'].get('stack'), 'shots': r.get('shots', []),
            'steps': r['steps'], 'extra': r.get('extra', {}), 'hidden': r['page'].get('hidden', [])}


def actual_sentence(c, j):
    screen = {'api_order': 'order', 'person': 'person', 'patient': 'patient', 'patient_dup': 'patient', 'program': 'program enrolment', 'concept': 'concept',
              'obs_add': 'observation', 'obs_edit': 'observation'}[c['screen']]
    shown = [m for m in j['messages'] if not m.startswith(('Person saved', 'Patient saved', 'Concept saved',
                                                           'Observation saved'))]
    if j['workflow'] == 'FAILURE':
        if j['stack']:
            return f'OpenMRS showed an error page ({"; ".join(j["stack"]["exceptions"][:1])[:160]}).'
        return f'The test could not be completed: {j["why"]}'
    if j['saved']:
        s = f'OpenMRS saved the {screen}'
        for d in j['db_expect']:
            s += f' (stored {d["sql"].split()[1]} = {d.get("actual")})'
        return s + ('; no message of this rule was shown.' if not c['present'] or c['present'] == ['Observation saved']
                    else '.')
    if shown:
        return f'OpenMRS refused to save the {screen} with: ' + ' | '.join(f'"{m}"' for m in shown[:4]) + '.'
    return f'OpenMRS did not save the {screen}; no message was shown.'


def main():
    cases = json.load(open(os.path.join(HERE, 'test_cases.json'), encoding='utf-8'))
    runs = {}
    for name in sorted(os.listdir(RES)) if os.path.isdir(RES) else []:
        p = os.path.join(RES, name, 'raw.json')
        if os.path.exists(p):
            runs[name] = json.load(open(p, encoding='utf-8'))
    out = []
    for c in cases:
        row = {k: c[k] for k in ('tc', 'rule', 'decision', 'rule_n', 'db', 'subject', 'status')}
        if c['status'] != 'to run':
            row.update(verdict='NOT EXECUTED', verdict_decision='NOT EXECUTED', verdict_workflow='NOT EXECUTED', actual=c['reason'],
                       why=c['reason'])
            out.append(row)
            continue
        run = runs.get(c['db'])
        g = next((x for x in (run or {}).get('groups', []) if x['group'] == c['group']), None)
        if g is None:
            row.update(verdict='NOT RUN YET', verdict_decision='NOT RUN YET', verdict_workflow='NOT RUN YET', actual='', why='')
            out.append(row)
            continue
        j = judge_case(c, g)
        row.update(verdict={'MATCH': 'PASS', 'MISMATCH': 'FAIL'}.get(j['decision'], 'BLOCKED'),
                   verdict_decision=j['decision'], verdict_workflow=j['workflow'], why=j['why'],
                   actual=actual_sentence(c, j), evidence=j, db_dir=c['db'])
        out.append(row)
    json.dump(out, open(os.path.join(RES, 'results.json'), 'w', encoding='utf-8'), indent=1)
    with open(os.path.join(RES, 'results_table.csv'), 'w', newline='', encoding='utf-8') as fh:
        w = csv.writer(fh)
        w.writerow(['TC', 'rule', 'decision table', 'rule n', 'database', 'subject', 'expected', 'observed', 'verdict',
                    'Decision', 'Workflow', 'reason'])
        for r in out:
            w.writerow([r['tc'], r['rule'], r['decision'], r['rule_n'], r['db'], r['subject'], r.get('expected', ''),
                        r['actual'], r['verdict'], r['verdict_decision'], r['verdict_workflow'], r['why']])
    ex = [r for r in out if r['verdict_decision'] not in ('NOT EXECUTED', 'NOT RUN YET')]
    count = lambda k, v: sum(1 for r in out if r[k] == v)  # noqa: E731
    lines = [f'cases: {len(out)}; executed: {len(ex)}; not executed: {count("verdict_decision", "NOT EXECUTED")}; '
             f'not run yet: {count("verdict_decision", "NOT RUN YET")}']
    for v in ('PASS', 'FAIL', 'BLOCKED'):
        lines.append(f'  {v}: {count("verdict", v)}')
    for v in ('MATCH', 'MISMATCH', 'INCONCLUSIVE'):
        lines.append(f'  Decision {v}: {count("verdict_decision", v)}')
    for v in ('SUCCESS', 'EXPECTED REJECTION', 'REJECTED BY OTHER CHECK', 'FAILURE'):
        lines.append(f'  Workflow {v}: {count("verdict_workflow", v)}')
    if ex:
        p = count('verdict_decision', 'MATCH')
        lines.append(f'agreement (PASS / executed): {p}/{len(ex)} = {100 * p / len(ex):.1f}%')
    lines.append('')
    for r in out:
        lines.append(f'{r["tc"]} {r["rule"]:12s} {r["db"] or "-":4s} {r["verdict"]:8s} {r["verdict_decision"]:13s} '
                     f'{r["verdict_workflow"]:24s} {r["actual"][:150]}' + (f'  [{r["why"][:160]}]' if r['why'] and
                                                                          r['verdict_decision'] != 'NOT EXECUTED'
                                                                          else ''))
    open(os.path.join(RES, 'summary.txt'), 'w', encoding='utf-8').write('\n'.join(lines) + '\n')
    print('\n'.join(lines))


if __name__ == '__main__':
    main()
