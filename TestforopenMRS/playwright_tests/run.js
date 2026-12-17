// OpenMRS (C03) UI validation runner: one session per database (new-system package version).
//   node run.js            all 8 databases
//   node run.js P08 P41    selected databases
// Session: [setup] stop OpenMRS, restore the fresh-installation baseline and import the test database, start OpenMRS;
// then through the browser: log in,
// rebuild the search index, run every group of cases (one Save per group); [setup] stop OpenMRS.
// Per group it records the numbered steps, screenshots, message boxes, alerts, the crash page (stack), the database
// rows before and after, and the openmrs.log lines written during the group -> results/<db>/raw.json.
import { createRequire } from 'node:module'
import fs from 'node:fs'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import * as L from './lib.js'

const require = createRequire(import.meta.url)
const { chromium } = require('@playwright/test')
const HERE = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(HERE, '..')
const PY = L.CONFIG.python || 'python'
// optional: openmrs.log and Tomcat's console log (evidence only; the verdicts do not depend on them)
const LOGS = L.CONFIG.log_files || []
const ALL = ['P08', 'P09', 'P12', 'P41', 'P42', 'P46', 'P49', 'P52']
const RANK = { person: 1, patient: 2, patient_dup: 2, program: 3, concept: 4, obs_edit: 5, obs_add: 6 }
const NOISE = /warnMethodIsUnguarded|DeprecationAwareExtProperties|Rescanning TLDs|org\.apache|CommonsLoggingOutput\.error|Attribute "moduleId"|AutoCloseVisitsTask|Privileges required: Edit Visits|No concept death cause found|getDefaultSerializer|DWRPatientService\.findBatchOfPatients|UnallowedIdentifierException|updateSearchIndexAsync/

function session(args, input) {
  const p = spawnSync(PY, [path.join(HERE, 'session.py'), ...args], { input, encoding: 'utf8', maxBuffer: 64 << 20 })
  if (p.status !== 0) throw new Error(`session ${args.join(' ')} failed: ${p.stderr.slice(-500)}`)
  return JSON.parse(p.stdout.trim().split('\n').pop())
}

// OpenMRS writes its validator warnings and DWR errors to Tomcat's console log; openmrs.log has the rest.
function logSizes() {
  return LOGS.map((f) => (fs.existsSync(f) ? fs.statSync(f).size : 0))
}

function logSince(offsets) {
  const out = []
  LOGS.forEach((f, i) => {
    if (!fs.existsSync(f)) return
    const size = fs.statSync(f).size
    const start = size < offsets[i] ? 0 : offsets[i]
    const fd = fs.openSync(f, 'r')
    const buf = Buffer.alloc(size - start)
    fs.readSync(fd, buf, 0, buf.length, start)
    fs.closeSync(fd)
    let trace = 0
    const seen = new Set()
    for (const l of buf.toString('utf8').split(/\r?\n/)) {
      if (/^(ERROR|WARN|INFO|DEBUG) -/.test(l)) {
        trace = 0
        if (NOISE.test(l)) continue
        out.push(`${path.basename(f)}: ${l.slice(0, 400)}`)
        if (/^(ERROR|WARN)/.test(l)) trace = 1
      } else if (trace && /^(Caused by|[\w.$]+(Exception|Error)\b)/.test(l)) {
        out.push(`${path.basename(f)}: ${l.slice(0, 300)}`); seen.clear()
      } else if (trace && /^\s+at org\.openmrs\./.test(l) && !/aop\.|SpringCGLIB|Proxy|filter\./.test(l)) {
        const k = l.trim()
        if (!seen.has(k) && seen.size < 8) { seen.add(k); out.push(`${path.basename(f)}: ${l.trim().slice(0, 300)}`) }
      }
    }
  })
  return { lines: out.slice(0, 120) }
}

async function runGroup(page, dbDir, g, cases, recorders) {
  const c0 = cases[0]
  const t = c0.target
  const rec = new L.Recorder(page, dbDir, cases.map((c) => c.tc).join('_'))
  recorders.current = rec
  const sqls = [...new Set(cases.flatMap((c) => c.records))]
  const res = { group: g, tcs: cases.map((c) => c.tc), screen: c0.screen, started: new Date().toISOString() }
  res.db_before = session(['rows'], JSON.stringify(sqls))
  const log0 = logSizes()
  let extra = {}
  try {
    await page.goto(`${L.BASE}/index.htm`); await L.settle(page, 300)
    if (c0.screen === 'person') {
      await L.openPerson(page, rec, t.family)
      await L.savePerson(page, rec)
    } else if (c0.screen === 'patient') {
      await L.openPatientDashboard(page, rec, t.family)
      await L.editAndSavePatient(page, rec)
    } else if (c0.screen === 'patient_dup') {
      await L.openPatientDashboard(page, rec, t.family)
      extra = await L.addSameIdentifierAndSave(page, rec)
    } else if (c0.screen === 'program') {
      await L.openPatientDashboard(page, rec, t.family)
      extra = await L.saveProgram(page, rec, t)
    } else if (c0.screen === 'concept') {
      await L.openConcept(page, rec, t)
      await L.editAndSaveConcept(page, rec)
    } else if (c0.screen === 'obs_add') {
      await L.addObservation(page, rec, t)
    } else if (c0.screen === 'obs_edit') {
      await L.editObservation(page, rec, t)
    }
    res.completed = true
  } catch (e) {
    res.completed = false
    res.error = String(e.message || e).split('\n')[0].slice(0, 400)
  }
  res.page = await L.capture(page)
  if (res.page.crash) await rec.shot('crash_page')
  res.extra = extra
  res.steps = rec.steps
  res.shots = rec.shots
  res.alerts = rec.alerts
  await page.waitForTimeout(1500)
  res.log = logSince(log0).lines
  res.db_after = session(['rows'], JSON.stringify(sqls))
  res.db_expect = cases.flatMap((c) => c.db_expect.map((d) => ({ tc: c.tc, ...d })))
  if (res.db_expect.length) {
    const vals = session(['rows'], JSON.stringify(res.db_expect.map((d) => d.sql)))
    res.db_expect.forEach((d, i) => { d.actual = vals[i].rows?.[0]?.[0] ?? null })
  }
  res.finished = new Date().toISOString()
  return res
}

async function runDb(name, cases) {
  const dbDir = path.join(ROOT, 'results', name)
  fs.mkdirSync(dbDir, { recursive: true })
  for (const f of fs.readdirSync(dbDir)) if (f.endsWith('.png')) fs.unlinkSync(path.join(dbDir, f))
  const out = { db: name, started: new Date().toISOString(), setup: [] }
  out.setup.push({ step: '[setup] stop OpenMRS', ...session(['stop']) })
  out.setup.push({ step: `[setup] restore the fresh-installation baseline and import test database ${name}`, ...session(['reset', name]) })
  out.setup.push({ step: '[setup] start OpenMRS', ...session(['start']) })
  const browser = await L_launch()
  const page = await browser.newPage({ viewport: { width: 1400, height: 1000 } })
  page.setDefaultTimeout(30000)
  const recorders = { current: null }
  page.on('dialog', async (d) => {
    if (recorders.current) recorders.current.alerts.push(d.message().slice(0, 2000))
    await d.accept().catch(() => {})
  })
  const srec = new L.Recorder(page, dbDir, 'session')
  recorders.current = srec
  out.session_steps = srec.steps
  try {
    await L.login(page, srec)
    await L.rebuildIndex(page, srec)
  } catch (e) {
    out.session_error = String(e.message || e).split('\n')[0]
  }
  const groups = {}
  for (const c of cases) (groups[c.group] ||= []).push(c)
  const order = Object.keys(groups).sort((a, b) => RANK[groups[a][0].screen] - RANK[groups[b][0].screen] || a.localeCompare(b))
  out.groups = []
  if (!out.session_error) {
    for (const g of order) {
      process.stdout.write(`${name} ${g} ${groups[g].map((c) => c.tc).join(',')} ... `)
      const r = await runGroup(page, dbDir, g, groups[g], recorders)
      console.log(r.completed ? 'done' : `stopped: ${r.error}`, r.page.crash ? '(crash page)' : '', r.alerts.length ? `alerts:${r.alerts.length}` : '')
      out.groups.push(r)
    }
  }
  await browser.close()
  out.setup.push({ step: '[setup] stop OpenMRS', ...session(['stop']) })
  out.finished = new Date().toISOString()
  fs.writeFileSync(path.join(dbDir, 'raw.json'), JSON.stringify(out, null, 1))
  return out
}

async function L_launch() {
  return chromium.launch({ channel: L.CONFIG.browser_channel || undefined, headless: L.CONFIG.headless !== false })
}

const all = JSON.parse(fs.readFileSync(path.join(HERE, 'test_cases.json'), 'utf8')).filter((c) => c.status === 'to run' && !c.api)  // API cases: run_api.py
const dbs = process.argv.slice(2).length ? process.argv.slice(2) : ALL
for (const name of dbs) {
  const cases = all.filter((c) => c.db === name)
  console.log(`== ${name}: ${cases.length} cases`)
  await runDb(name, cases)
}
