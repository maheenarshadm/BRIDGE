// Shared helpers for the black-box UI test scripts (jBilling 3.0.1, Playwright driving Microsoft Edge).
// Environment control (snapshot restore, start/stop of jBilling, context SQL) and supporting evidence
// (database rows, jBilling log lines) live here; every test step itself goes through the browser.
'use strict';
const fs = require('fs');
const path = require('path');
const { execFileSync, spawn } = require('child_process');
const { chromium } = require('playwright');   // npm install (package.json), or NODE_PATH pointing to an existing Playwright 1.60 install

// Paths are relative to this script: REV = the package folder (parent of ui_tests), ENV = jbilling_env two levels above it.
// JB_ENV can override the jBilling environment folder.
const REV = path.resolve(__dirname, '..');
const ENV = process.env.JB_ENV ? path.resolve(process.env.JB_ENV) : path.resolve(REV, '..', '..', 'jbilling_env');
const PSQL = `${ENV}/pgsql/bin/psql.exe`;
const LOG = `${ENV}/jBilling/logs/jbilling.log`;
const BASE = 'http://localhost:8080/jbilling';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const stamp = () => new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);

// ---------- database (supporting evidence and context SQL only) ----------
function psql(sql, db = 'jbilling_test') {
  return execFileSync(PSQL, ['-h', 'localhost', '-U', 'jbilling', '-d', db, '-v', 'ON_ERROR_STOP=1', '-At', '-F', '|', '-c', sql],
    { encoding: 'utf8' }).trim();
}
const rows = sql => { const t = psql(sql); return t ? t.split(/\r?\n/) : []; };

// ---------- jBilling log (supporting evidence) ----------
const logSize = () => (fs.existsSync(LOG) ? fs.statSync(LOG).size : 0);
function logSince(offset, pattern, max = 40) {
  if (!fs.existsSync(LOG)) return [];
  const fd = fs.openSync(LOG, 'r');
  const len = fs.statSync(LOG).size - offset;
  if (len <= 0) { fs.closeSync(fd); return []; }
  const buf = Buffer.alloc(len); fs.readSync(fd, buf, 0, len, offset); fs.closeSync(fd);
  const re = new RegExp(pattern);
  return buf.toString('utf8').split(/\r?\n/).filter(l => re.test(l)).slice(0, max);
}

// ---------- jBilling process ----------
async function up(timeout = 5000) {
  try { const r = await fetch(`${BASE}/login/auth`, { signal: AbortSignal.timeout(timeout) }); return r.status < 500; }
  catch { return false; }
}
let proc = null;
async function startJB(logTo) {
  if (await up()) throw new Error('jBilling is already running; stop it first (this script only controls the instance it starts)');
  const out = fs.openSync(logTo, 'a');
  proc = spawn('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', `${ENV}/start-jbilling.ps1`],
    { stdio: ['ignore', out, out], windowsHide: true });
  const t0 = Date.now();
  while (Date.now() - t0 < 15 * 60e3) {
    if (await up()) { await sleep(3000); return; }
    if (proc.exitCode !== null) throw new Error(`jBilling start script exited with ${proc.exitCode}`);
    await sleep(5000);
  }
  throw new Error('jBilling did not come up within 15 minutes');
}
async function stopJB() {
  if (!proc) return;
  try { execFileSync('taskkill', ['/PID', String(proc.pid), '/T', '/F'], { stdio: 'ignore' }); } catch { /* already gone */ }
  proc = null;
  const t0 = Date.now();
  while (Date.now() - t0 < 120e3 && await up(2000)) await sleep(2000);
  if (await up(2000)) throw new Error('jBilling still answering after stop');
}
function ensurePostgres() {
  const ctl = `${ENV}/pgsql/bin/pg_ctl.exe`;
  try { execFileSync(ctl, ['-D', `${ENV}/pgdata`, 'status'], { stdio: 'ignore' }); }
  catch { execFileSync(ctl, ['-D', `${ENV}/pgdata`, '-l', `${ENV}/pgdata/server.log`, '-w', 'start'], { stdio: 'ignore', windowsHide: true }); }
}
function restoreSnapshot(snap) {
  ensurePostgres();
  psql('DROP DATABASE IF EXISTS jbilling_test;', 'postgres');
  psql(`CREATE DATABASE jbilling_test WITH OWNER jbilling TEMPLATE ${snap};`, 'postgres');
}

// ---------- browser ----------
async function browser() {
  const b = await chromium.launch({ channel: 'msedge', headless: process.env.HEADED !== '1' });
  const ctx = await b.newContext({ viewport: { width: 1400, height: 1000 } });
  ctx.setDefaultTimeout(30e3);
  return { b, page: await ctx.newPage() };
}
async function login(page, st) {
  await page.goto(`${BASE}/login/auth`);
  await page.fill('input[name="j_username"]', st.admin_user);
  await page.fill('input[name="j_password"]', st.admin_password);
  await page.selectOption('select[name="j_client_id"]', String(st.company_id));
  await page.locator('form').first().locator('a.submit, button[type=submit], input[type=submit]').first().click();
  await page.waitForURL(u => !String(u).includes('login/auth'), { timeout: 60e3 }).catch(() => {});
  await page.waitForLoadState('networkidle').catch(() => {});
  if (page.url().includes('login/auth')) throw new Error('login failed');
}
// Messages jBilling shows at the top of a page (success / error boxes).
async function messages(page) {
  const out = [];
  for (const el of await page.locator('.msg-box').all()) {
    if (await el.isVisible().catch(() => false)) out.push((await el.innerText()).replace(/\s+/g, ' ').trim());
  }
  return out.filter(Boolean);
}
const bodyText = async page => (await page.locator('body').innerText()).replace(/\s+/g, ' ');

// ---------- recording ----------
class Recorder {
  constructor(session) {
    this.dir = `${REV}/ui_tests/runs/${session}_${stamp()}`;
    fs.mkdirSync(`${this.dir}/screens`, { recursive: true });
    this.session = session; this.results = []; this.cur = null;
  }
  begin(tc, rule, db) { this.cur = { tc, rule, db, steps: [], checks: [], evidence: {}, decision: null, workflow: null, notes: [] }; this.n = 0; }
  step(t) { this.cur.steps.push(t); console.log(`  ${this.cur.tc} | ${t}`); }
  async shot(page, label) {
    const f = `screens/${this.cur.tc}_${String(++this.n).padStart(2, '0')}_${label.replace(/[^A-Za-z0-9]+/g, '_')}.png`;
    await page.screenshot({ path: `${this.dir}/${f}`, fullPage: true }).catch(() => {});
    this.cur.evidence[`screenshot ${label}`] = f;
  }
  check(name, ok, observed) { this.cur.checks.push({ name, ok: !!ok, observed }); console.log(`  ${this.cur.tc} | ${ok ? 'OK  ' : 'FAIL'} ${name}: ${JSON.stringify(observed)}`); return !!ok; }
  ev(k, v) { this.cur.evidence[k] = v; }
  note(t) { this.cur.notes.push(t); }
  end(decision, workflow) {
    Object.assign(this.cur, { decision, workflow, at: new Date().toISOString() });
    this.results.push(this.cur); this.save();
    console.log(`  ${this.cur.tc} => decision ${decision}, workflow ${workflow}`);
  }
  save() { fs.writeFileSync(`${this.dir}/results.json`, JSON.stringify({ session: this.session, results: this.results }, null, 1)); }
}

module.exports = { ENV, REV, BASE, LOG, ensurePostgres, psql, rows, logSize, logSince, startJB, stopJB, up, restoreSnapshot, browser, login,
  messages, bodyText, Recorder, sleep, stamp };
