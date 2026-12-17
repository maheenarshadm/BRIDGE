// Black-box UI test script for the jBilling BRIDGE test plan (TC-JB-01 .. TC-JB-20).
// Usage:  node run.js A | B | all        (HEADED=1 to watch the browser)
//
// Each session: restore the arranged snapshot of its BRIDGE database (clean state), start jBilling, run the test cases
// through Microsoft Edge exactly as the plan's "Entry point (steps)", check the plan's "Expected result" on screen,
// collect supporting evidence (screenshots, the matching jBilling log lines, the database row behind what the screen
// shows), stop jBilling. Steps that cannot be done in the UI are marked [setup, not UI] and are context data.
// Results: runs/<session>_<time>/results.json + screens/; two verdicts per case (decision / workflow).
'use strict';
const fs = require('fs');
const L = require('./lib');
const { BASE } = L;

const STATE = tag => JSON.parse(fs.readFileSync(`${L.REV}/results/state_${tag}.json`, 'utf8'));
const go = async (page, u) => { await page.goto(`${BASE}/${u}`); await page.waitForLoadState('networkidle').catch(() => {}); };
const settle = async page => { await page.waitForLoadState('networkidle').catch(() => {}); await L.sleep(1500); };
const has = (lines, s) => lines.some(l => l.includes(s));

// ---------------- page actions (what a tester does) ----------------
async function customerStatus(page, id) {
  await go(page, `customer/list/${id}`);
  const t = await L.bodyText(page);
  const m = t.match(new RegExp(`User ID ${id} Login Name \\S+ Status (.+?) Created Date`));
  return m ? m[1].trim() : null;
}
async function orderView(page, id) {
  await go(page, `order/list/${id}`);
  const t = await L.bodyText(page);
  const g = re => (t.match(re) || [])[1] || null;
  return { status: g(/Status: (\S+) Type:/), activeUntil: g(/Active Until: (\S*) Cycle Start/) ?? '', text: t };
}
async function orderIds(page) {
  await go(page, 'order/list?max=50');
  const rows = await page.locator('table tbody tr').allInnerTexts();
  const out = {};
  for (const r of rows) { const m = r.trim().match(/^(\d{4,})\s+(.+?)\s+\S+\s+(\S*US\$\S+)\s*$/s); if (m) out[m[1]] = { customer: m[2].trim(), amount: m[3] }; }
  return out;
}
async function editActiveUntil(page, rec, id, value) {
  await go(page, `order/list/${id}`);
  rec.step(`Orders > open order ${id} > Edit this Order`);
  await page.click('a.submit.edit:has-text("Edit this Order")'); await settle(page);
  const f = page.locator('input[name="activeUntil"]');
  rec.step(value ? `Details: set Active Until to ${value}` : 'Details: clear Active Until');
  const M = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  const want = value ? `to ${value.slice(0, 2)}-${M[Number(value.slice(3, 5)) - 1]}-${value.slice(6)}` : null;
  const hdr = async () => (await page.locator('#review-box .header').innerText().catch(() => '')).replace(/\s+/g, ' ');
  let header = '';
  for (let i = 0; i < 3; i++) {   // type the date, then click outside so the date picker closes (its onClose sends the date)
    await f.click(); await f.fill(value);
    await page.locator('#review-box .header h1').click();
    for (let k = 0; k < 20; k++) {
      await L.sleep(500); header = await hdr();
      if (want ? header.includes(want) : !/ to /i.test(header)) break;
    }
    if (want ? header.includes(want) : !/ to /i.test(header)) break;
  }
  rec.ev('order header after the date was entered', header);
  await rec.shot(page, 'builder before save');
  rec.step('Click Save Changes');
  await Promise.all([page.waitForLoadState('load'), page.click('#review-box a.submit.save:has-text("Save Changes")')]);
  await settle(page);
  await rec.shot(page, 'after save');
  return { messages: await L.messages(page), url: page.url() };
}
async function generateInvoice(page, rec, id) {
  await go(page, `order/list/${id}`);
  rec.step(`Orders > open order ${id} > Generate Invoice`);
  const off = L.logSize();
  await Promise.all([page.waitForLoadState('load'), page.click('a.submit.order:has-text("Generate Invoice")')]);
  await settle(page);
  const msgs = await L.messages(page);
  await rec.shot(page, 'after generate invoice');
  const log = L.logSince(off, 'sbp:|Flat Price|Percentage Price|Calculating tax|Exception|FATAL');
  return { messages: msgs, log };
}
async function invoiceOfOrder(page, rec, id) {
  await go(page, `order/list/${id}`);
  const link = page.locator('a[href*="/invoice/"]').filter({ hasText: /\d/ }).last();
  if (!(await link.count())) return null;
  rec.step('Open the generated invoice (Invoices Generated on the order page)');
  await link.click(); await settle(page);
  const lines = [];
  for (const r of await page.locator('table tr').allInnerTexts()) {
    const s = r.replace(/\s+/g, ' ').trim();
    if (/Period from|Tax line/.test(s)) lines.push(s);
  }
  await rec.shot(page, 'invoice');
  const t = await L.bodyText(page);
  return { url: page.url(), id: (t.match(/Invoice (\d[\d,]*)/) || [])[1], lines };
}
async function saveAging(page, rec, inUse, days, grace) {
  rec.step('Configuration > Aging');
  await go(page, 'config/aging');
  const n = Number(await page.locator('input[name="recCnt"]').inputValue());
  const names = { 1: 'Active', 2: 'Overdue', 3: 'Overdue 2', 4: 'Overdue 3', 5: 'Suspended', 6: 'Suspended 2', 7: 'Suspended 3', 8: 'Deleted' };
  const set = [];
  for (let i = 0; i < n; i++) {
    const sid = Number(await page.locator(`input[name="obj[${i}].statusId"]`).inputValue());
    const cb = page.locator(`input[type=checkbox][name="obj[${i}].inUse"]`);
    if (await cb.count()) { await cb.setChecked(!!inUse[sid]); set.push(`${names[sid]} ${inUse[sid] ? 'in use' : 'not in use'}`); }
    const d = page.locator(`input[name="obj[${i}].days"]`);
    if (await d.count() && days[sid] !== undefined) await d.fill(String(days[sid]));
  }
  await page.fill('input[name="gracePeriod"]', String(grace));
  rec.step(`Set: ${set.join(', ')}; For Days ${JSON.stringify(days)}; Grace Period ${grace}; click Save Changes`);
  await Promise.all([page.waitForLoadState('load'), page.click('#save-aging-form ~ * a.submit.save, a.submit.save:has-text("Save Changes")')]);
  await settle(page);
  return L.messages(page);
}
async function setAgeingStart(page, rec, when) {
  const ts = `${when.getFullYear()}${String(when.getMonth() + 1).padStart(2, '0')}${String(when.getDate()).padStart(2, '0')}-${String(when.getHours()).padStart(2, '0')}${String(when.getMinutes()).padStart(2, '0')}`;
  rec.step('Configuration > Plug-ins > Scheduled Plug-ins: open the ageing plug-in (AgeingProcessTask) > Edit Plug-in');
  await go(page, 'plugin/index');
  await page.getByText('Scheduled Plug-ins', { exact: false }).first().click(); await settle(page);
  await page.locator('a').filter({ hasText: 'AgeingProcessTask' }).first().click(); await settle(page);
  await Promise.all([page.waitForLoadState('load'), page.locator('a.submit:has-text("Edit Plug-in")').click()]);
  await settle(page);
  const shown = await page.locator('input[name="plg-parm-start_time"]').inputValue();
  rec.ev('start_time field as shown by the edit form', shown || '(empty)');
  rec.step(`Set start_time = ${ts}, interval = 1; click Save Plug-in`);
  await page.fill('input[name="plg-parm-start_time"]', ts);
  if (await page.locator('input[name="plg-parm-interval"]').count()) await page.fill('input[name="plg-parm-interval"]', '1');
  await Promise.all([page.waitForLoadState('load'), page.click('a.submit.save:has-text("Save Plug-in")')]);
  await settle(page);
  const m = await L.messages(page);
  await rec.shot(page, 'ageing plug-in saved');
  return { ts, messages: m };
}
async function createOrderWithW(page, rec, userId) {
  rec.step(`Customers > open customer ${userId} > Create Order`);
  await go(page, `customer/list/${userId}`);
  const off = L.logSize();
  await Promise.all([page.waitForLoadState('load'), page.click('a.submit.order:has-text("Create Order")')]);
  await settle(page);
  rec.step('Order builder: Products tab > click product W (Suite product W)');
  await page.click('a[href="#ui-tabs-2"]'); await settle(page);
  await page.locator('#ui-tabs-2 a').filter({ hasText: 'Suite product W' }).first().click();
  await page.locator('#review-lines li.line', { hasText: 'Suite product W' }).first().waitFor({ timeout: 15000 }).catch(() => {});
  await settle(page);
  await rec.shot(page, 'order builder after adding W');
  const review = (await page.locator('#review-box').innerText().catch(() => '')).replace(/\s+/g, ' ');
  return { review, lineAdded: /Suite product W/.test(review), total: (review.match(/Total = (\S+)/) || [])[1],
    messages: await L.messages(page), log: L.logSince(off, 'exchange|Converting|SessionInternalError|Exception', 10) };
}
async function inspect(page, rec, id, label) {
  await go(page, `customerInspector/inspect/${id}`);
  const box = await page.locator('#blacklist').isVisible().catch(() => false);
  const err = /unhandled exception/i.test(await L.bodyText(page));
  await rec.shot(page, `inspector ${label}`);
  return { blacklistMatchesBox: box, errorPage: err };
}
async function setPreference(page, rec, type, value) {
  rec.step(`Configuration > All > preference ${type}: set value ${value}; Save Changes`);
  await go(page, 'config/index');
  await page.locator(`tr#type-${type} a`).first().click(); await settle(page);
  await page.fill('input[name="preference.value"]', String(value));
  await Promise.all([page.waitForLoadState('load'), page.click('#save-preference-form ~ * a.submit.save, a.submit.save:visible:has-text("Save Changes")')]);
  await settle(page);
  return L.messages(page);
}

// ---------------- ageing run (plug-in start time + restart; jBilling reads scheduled plug-ins at start-up) -------------
async function ageingRun(ctx, rec) {
  const when = new Date(Date.now() + 8 * 60e3);
  const r = await setAgeingStart(ctx.page, rec, when);
  rec.ev('ageing plug-in save', r);
  await ctx.b.close();
  rec.step('Restart jBilling and wait until the start time has passed');
  await L.stopJB();
  const off = L.logSize();
  await L.startJB(`${rec.dir}/jbilling_console.log`);
  const deadline = when.getTime() + 6 * 60e3;
  while (Date.now() < deadline) {
    if (L.logSince(off, 'Ended ageing at').length) break;
    await L.sleep(5000);
  }
  const log = L.logSince(off, 'AgeingProcessTask|BasicAgeingTask', 80);
  rec.ev('ageing log', log);
  Object.assign(ctx, await L.browser()); await L.login(ctx.page, ctx.st);
  return { ran: has(log, 'Ended ageing at'), log };
}

// ---------------- sessions ----------------
async function sessionA() {
  const rec = new L.Recorder('A'); const st = STATE('A'); const S = st.company_id;
  console.log(`Session A -> ${rec.dir}`);
  L.restoreSnapshot('snap_a_arranged');
  await L.startJB(`${rec.dir}/jbilling_console.log`);
  const ctx = { st, ...(await L.browser()) }; await L.login(ctx.page, st);
  try {
    // TC-JB-06
    rec.begin('TC-JB-06', 'ACV.R1', 'DB-A');
    const m6 = await saveAging(ctx.page, rec, { 2: 1, 5: 1 }, { 2: 30, 5: 0 }, 5);
    await rec.shot(ctx.page, 'aging saved');
    rec.step('Reopen Configuration > Aging');
    rec.ev('stored steps (status|days)', L.rows(`select status_id||'|'||days from ageing_entity_step where entity_id=${S} order by status_id`));
    const ok6 = rec.check('message "Ageing configuration steps updated successfully"', has(m6, 'updated successfully'), m6);
    rec.end(ok6 ? 'MATCH' : 'MISMATCH', ok6 ? 'SUCCESS' : 'FAILURE');

    // pre-checks for the ageing cases
    const pre = { c2000001: await customerStatus(ctx.page, 2000001), c6000003: await customerStatus(ctx.page, 6000003),
      o16000005: (await orderView(ctx.page, 16000005)).status };
    rec.begin('AGEING-RUN-A', 'setup for TC-JB-01/03/04/05', 'DB-A');
    rec.ev('before the run', pre);
    const run = await ageingRun(ctx, rec);
    rec.check('ageing process ran (log "Ended ageing")', run.ran, run.ran);
    rec.end(run.ran ? 'n/a' : 'INCONCLUSIVE', run.ran ? 'SUCCESS' : 'BLOCKED');
    const page = ctx.page;
    const after = { c2000001: await customerStatus(page, 2000001), c6000003: await customerStatus(page, 6000003),
      o16000005: (await orderView(page, 16000005)).status };

    rec.begin('TC-JB-01', 'IOC.R1', 'DB-A');
    rec.step('Before: invoice 1 due 03/09/1972 Unpaid; customer 2000001 Active'); rec.step('Run ageing'); rec.step('Customers > customer 2000001: read Status');
    await customerStatus(page, 2000001); await rec.shot(page, 'customer 2000001');
    rec.ev('log', run.log.filter(l => /overdue/i.test(l) && /1972-03-09/.test(l)));
    const ok1 = rec.check('customer 2000001 Active -> Overdue', pre.c2000001 === 'Active' && after.c2000001 === 'Overdue', `${pre.c2000001} -> ${after.c2000001}`);
    rec.end(ok1 ? 'MATCH' : (run.ran ? 'MISMATCH' : 'INCONCLUSIVE'), run.ran ? 'SUCCESS' : 'BLOCKED');

    rec.begin('TC-JB-03', 'ASA.R1', 'DB-A');
    rec.step('Customers > customer 2000001: Status before and after the ageing run');
    rec.ev('log', run.log.filter(l => /user 2000001 status/.test(l)));
    const ok3 = rec.check('moves to the first in-use step (Overdue)', after.c2000001 === 'Overdue', after.c2000001);
    rec.end(ok3 ? 'MATCH' : (run.ran ? 'MISMATCH' : 'INCONCLUSIVE'), run.ran ? 'SUCCESS' : 'BLOCKED');

    rec.begin('TC-JB-04', 'ASA.R2', 'DB-A');
    rec.step('Customers > customer 6000003: Status before (Overdue 2) and after the ageing run');
    await customerStatus(page, 6000003); await rec.shot(page, 'customer 6000003');
    rec.ev('log', run.log.filter(l => /6000003/.test(l)));
    const ok4 = rec.check('Overdue 2 -> Suspended', pre.c6000003 === 'Overdue 2' && after.c6000003 === 'Suspended', `${pre.c6000003} -> ${after.c6000003}`);
    rec.end(ok4 ? 'MATCH' : (run.ran ? 'MISMATCH' : 'INCONCLUSIVE'), run.ran ? 'SUCCESS' : 'BLOCKED');

    rec.begin('TC-JB-05', 'AOA.R4', 'DB-A');
    rec.step('Orders > order 16000005: Status before and after the ageing run');
    await orderView(page, 16000005); await rec.shot(page, 'order 16000005');
    rec.ev('order status events (DB)', L.psql(`select count(*) from event_log where table_id=(select id from jbilling_table where name='purchase_order') and foreign_id=16000005`));
    const ok5 = rec.check('order 16000005 stays Active', pre.o16000005 === 'Active' && after.o16000005 === 'Active', `${pre.o16000005} -> ${after.o16000005}`);
    rec.end(ok5 ? 'MATCH' : (run.ran ? 'MISMATCH' : 'INCONCLUSIVE'), run.ran ? 'SUCCESS' : 'BLOCKED');

    // TC-JB-11 OPI.R1
    rec.begin('TC-JB-11', 'OPI.R1', 'DB-A');
    let before = await orderIds(page);
    const r11 = await editActiveUntil(page, rec, 12000002, '');
    rec.step('Orders: look at the orders of customer 95000201');
    let afterIds = await orderIds(page); let added = Object.keys(afterIds).filter(k => !before[k]);
    const ov11 = await orderView(page, 12000002);
    rec.ev('new orders', added.map(k => ({ id: k, ...afterIds[k] })));
    rec.ev('messages after save', r11.messages);
    if (!has(r11.messages, 'Updated order')) rec.note('No "Updated order" message is shown after this save.');
    const s11 = rec.check('saved: order shows empty Active Until, no error shown', ov11.activeUntil === '' && !has(r11.messages, 'error'), { activeUntil: ov11.activeUntil, messages: r11.messages });
    const ok11 = rec.check('no credit order', added.length === 0, added);
    rec.end(ok11 ? 'MATCH' : 'MISMATCH', s11 ? 'SUCCESS' : 'FAILURE');

    // TC-JB-13 OPI.R4
    rec.begin('TC-JB-13', 'OPI.R4', 'DB-A');
    before = await orderIds(page);
    const r13 = await editActiveUntil(page, rec, 11000001, '08-03-1972');
    rec.step('Orders: look at the orders of customer 95000201');
    afterIds = await orderIds(page); added = Object.keys(afterIds).filter(k => !before[k]);
    rec.ev('new orders', added.map(k => ({ id: k, ...afterIds[k] })));
    rec.ev('credit order rows (DB)', L.rows(`select id, active_since, active_until from purchase_order where notes like '%cancellation of order 11000001%'`));
    const ov13 = await orderView(page, 11000001);
    rec.ev('messages after save', r13.messages);
    if (!has(r13.messages, 'Updated order')) rec.note('No "Updated order" message is shown after this save (the save itself succeeded).');
    const s13 = rec.check('saved: order shows Active Until 08-Mar-1972, no error shown', /08-Mar-1972/.test(ov13.activeUntil) && !has(r13.messages, 'error'), { activeUntil: ov13.activeUntil, messages: r13.messages });
    const ok13 = rec.check('a new credit order appears', added.length === 1 && /-/.test(afterIds[added[0]].amount), added.map(k => afterIds[k]));
    rec.end(ok13 ? 'MATCH' : 'MISMATCH', s13 ? 'SUCCESS' : 'FAILURE');

    // TC-JB-15 CSS.R1 + TC-JB-18 TCM.R1
    rec.begin('TC-JB-15', 'CSS.R1', 'DB-A');
    const g15 = await generateInvoice(page, rec, 14000003);
    const inv15 = await invoiceOfOrder(page, rec, 14000003);
    rec.ev('messages', g15.messages); rec.ev('invoice', inv15); rec.ev('log', g15.log.filter(l => /sbp/.test(l)));
    const s15 = rec.check('message "Successfully generated invoice"', has(g15.messages, 'Successfully generated invoice'), g15.messages);
    const ok15 = rec.check('product line "Period from 03/09/1972"', !!inv15 && has(inv15.lines, 'Period from 03/09/1972'), inv15 && inv15.lines);
    rec.end(ok15 ? 'MATCH' : 'MISMATCH', s15 ? 'SUCCESS' : 'FAILURE');
    rec.begin('TC-JB-18', 'TCM.R1', 'DB-A');
    rec.step('Same invoice as TC-JB-15: read the tax line');
    rec.ev('invoice', inv15); rec.ev('log', g15.log.filter(l => /Percentage|Flat/.test(l)));
    const ok18 = rec.check('tax line "Tax line for percentage tax item 18000001" 0.30', !!inv15 && inv15.lines.some(l => /percentage tax item 18000001/.test(l) && /0\.30/.test(l)), inv15 && inv15.lines);
    rec.end(ok18 ? 'MATCH' : 'MISMATCH', s15 ? 'SUCCESS' : 'FAILURE');

    // TC-JB-20 TCN.R2
    rec.begin('TC-JB-20', 'TCN.R2', 'DB-A');
    const g20 = await generateInvoice(page, rec, 16000005);
    const inv20 = await invoiceOfOrder(page, rec, 16000005);
    rec.ev('messages', g20.messages); rec.ev('log', g20.log);
    const dec20 = rec.check('tax calculated (log "Calculating tax on", internal only)', has(g20.log, 'Calculating tax on'), g20.log.filter(l => /Calculating tax/.test(l)));
    const wf20 = rec.check('invoice generated', has(g20.messages, 'Successfully generated invoice') && !!inv20, g20.messages);
    rec.end(dec20 ? 'MATCH' : 'INCONCLUSIVE', wf20 ? 'SUCCESS' : 'FAILURE');

    // TC-JB-14 BFE.R1
    rec.begin('TC-JB-14', 'BFE.R1', 'DB-A');
    rec.step('Customers > customer 95000201 > Inspect this customer > Add to Blacklist');
    await go(page, 'customerInspector/inspect/95000201');
    await Promise.all([page.waitForLoadState('load'), page.click('a.submit.add:has-text("Add to Blacklist")')]); await settle(page);
    rec.ev('blacklist messages', await L.messages(page));
    rec.step('Inspect this customer: look for Blacklist Matches');
    const i1 = await inspect(page, rec, 95000201, 'default');
    const filt = L.psql(`select id from pluggable_task where entity_id=${S} and type_id=42`);
    rec.ev('PaymentFilter plug-in id (shown under Configuration > Plug-ins)', filt);
    rec.ev('control set', await setPreference(page, rec, 43, filt));
    const i2 = await inspect(page, rec, 95000201, 'control');
    rec.ev('reset', await setPreference(page, rec, 43, 0));
    const i3 = await inspect(page, rec, 95000201, 'reset');
    rec.check('default (0): no Blacklist Matches box', !i1.blacklistMatchesBox && !i1.errorPage, i1);
    const ctl = rec.check('control: box shown', i2.blacklistMatchesBox, i2);
    rec.check('reset: no box', !i3.blacklistMatchesBox, i3);
    const ok14 = !i1.blacklistMatchesBox && !i1.errorPage && ctl && !i3.blacklistMatchesBox;
    rec.end(ok14 ? 'MATCH' : (ctl ? 'MISMATCH' : 'INCONCLUSIVE'), !i1.errorPage ? 'SUCCESS' : 'FAILURE');

    // TC-JB-10 CER.R3
    rec.begin('TC-JB-10', 'CER.R3', 'DB-A');
    rec.step('[setup, not UI] context A-C21/A-C22: remove the completion rate of currency 1000001; customer 95000901 in currency 1000001 with contact');
    L.psql(fs.readFileSync(`${L.REV}/context_A_cer.sql`, 'utf8').replace(/\{S\}/g, S).replace(/\{CTYPE\}/g, st.primary_contact_type));
    const o10 = await createOrderWithW(page, rec, 95000901);
    rec.ev('order builder', o10);
    L.psql('INSERT INTO currency_exchange (id, entity_id, currency_id, rate, create_datetime, optlock) VALUES (95000001, 0, 1000001, 1.0, now(), 0);');
    rec.step('[setup, not UI] rate of currency 1000001 put back');
    const dec10 = rec.check('product W cannot be priced (log "doesn\'t have a defualt exchange")', has(o10.log, 'defualt exchange'), o10.log.slice(0, 2));
    rec.check('product line not added', !o10.lineAdded, o10.review.slice(0, 200));
    rec.check('message shown to the user', o10.messages.length > 0, o10.messages);
    rec.end(dec10 ? 'MATCH' : 'MISMATCH', dec10 ? (o10.messages.length ? 'EXPECTED REJECTION' : 'EXPECTED REJECTION (silent)') : 'FAILURE');
  } finally {
    rec.save(); await ctx.b.close().catch(() => {}); await L.stopJB();
  }
  return rec;
}

async function sessionB() {
  const rec = new L.Recorder('B'); const st = STATE('B');
  console.log(`Session B -> ${rec.dir}`);
  L.restoreSnapshot('snap_b_arranged');
  await L.startJB(`${rec.dir}/jbilling_console.log`);
  const ctx = { st, ...(await L.browser()) }; await L.login(ctx.page, st);
  try {
    const pre = await customerStatus(ctx.page, 95000201);
    rec.begin('AGEING-RUN-B', 'setup for TC-JB-02', 'DB-B');
    rec.ev('customer 95000201 before', pre);
    const run = await ageingRun(ctx, rec);
    rec.check('ageing process ran', run.ran, run.ran);
    rec.end(run.ran ? 'n/a' : 'INCONCLUSIVE', run.ran ? 'SUCCESS' : 'BLOCKED');
    const page = ctx.page;

    rec.begin('TC-JB-02', 'IOC.R2', 'DB-B');
    rec.step('Before: invoice 1000002 due 11/24/2061 Unpaid; customer 95000201 Active'); rec.step('Run ageing'); rec.step('Customers > customer 95000201: read Status');
    const a2 = await customerStatus(page, 95000201); await rec.shot(page, 'customer 95000201');
    rec.ev('log', run.log.filter(l => /2061-11-24/.test(l)));
    const ok2 = rec.check('customer 95000201 stays Active', pre === 'Active' && a2 === 'Active', `${pre} -> ${a2}`);
    rec.end(ok2 ? 'MATCH' : (run.ran ? 'MISMATCH' : 'INCONCLUSIVE'), run.ran ? 'SUCCESS' : 'BLOCKED');

    rec.begin('TC-JB-09', 'CER.R2', 'DB-B');
    const o9 = await createOrderWithW(page, rec, 7000006);
    rec.ev('order builder', o9);
    rec.note('Generated rates are 1.0: a converted and an unconverted price are the same number (non-discriminating).');
    const ok9 = rec.check('product W added, no error', o9.lineAdded && !has(o9.log, 'defualt exchange') && !o9.messages.length, { total: o9.total, messages: o9.messages });
    rec.end(ok9 ? 'INCONCLUSIVE' : 'MISMATCH', ok9 ? 'SUCCESS' : 'FAILURE');

    rec.begin('TC-JB-12', 'OPI.R2', 'DB-B');
    const before = await orderIds(page);
    const r12 = await editActiveUntil(page, rec, 11000001, '08-03-1972');
    rec.step('Orders: look at the orders of customer 95000201');
    const afterIds = await orderIds(page); const added = Object.keys(afterIds).filter(k => !before[k]);
    const ov12 = await orderView(page, 11000001);
    rec.ev('new orders', added.map(k => ({ id: k, ...afterIds[k] })));
    rec.ev('messages after save', r12.messages);
    if (!has(r12.messages, 'Updated order')) rec.note('No "Updated order" message is shown after this save.');
    const s12 = rec.check('saved: order shows Active Until 08-Mar-1972, no error shown', /08-Mar-1972/.test(ov12.activeUntil) && !has(r12.messages, 'error'), { activeUntil: ov12.activeUntil, messages: r12.messages });
    const ok12 = rec.check('no credit order', added.length === 0, added);
    rec.end(ok12 ? 'MATCH' : 'MISMATCH', s12 ? 'SUCCESS' : 'FAILURE');

    rec.begin('TC-JB-19', 'TCM.R2', 'DB-B');
    rec.note('Attempt 1 as generated (tax item 19000002 has no price)');
    const g1 = await generateInvoice(page, rec, 15000004);
    rec.ev('attempt 1 messages', g1.messages); rec.ev('attempt 1 log', g1.log);
    rec.step('[setup, not UI] context B-C19: price 5.00 USD for tax item 19000002');
    L.psql('INSERT INTO item_price (id, item_id, currency_id, price, optlock) VALUES (95000701, 19000002, 1, 5.00, 0);');
    rec.note('Attempt 2 with the price row');
    const g2 = await generateInvoice(page, rec, 15000004);
    const inv19 = await invoiceOfOrder(page, rec, 15000004);
    rec.ev('attempt 2 messages', g2.messages); rec.ev('attempt 2 log', g2.log); rec.ev('invoice', inv19);
    rec.check('attempt 1: invoice generated', has(g1.messages, 'Successfully generated invoice'), g1.messages);
    const ok19 = rec.check('attempt 2: flat tax line 5.00', !!inv19 && inv19.lines.some(l => /flat price for tax item 19000002/.test(l) && /5\.00/.test(l)), inv19 && inv19.lines);
    rec.end(ok19 ? 'MATCH' : (has(g1.log, 'Flat Price') ? 'MATCH (log only)' : 'MISMATCH'),
      has(g1.messages, 'Successfully generated invoice') ? 'SUCCESS' : (ok19 ? 'FAILURE as generated; SUCCESS after B-C19' : 'FAILURE'));

    rec.begin('TC-JB-16', 'CSS.R2', 'DB-B');
    rec.step('Same invoice as TC-JB-19 attempt 2 (order 15000004): read the product line period');
    rec.ev('invoice', inv19); rec.ev('log', g2.log.filter(l => /sbp/.test(l)));
    const ok16 = rec.check('period ends 04/08/1972 (computed from cycle start 03/09/1972)', !!inv19 && inv19.lines.some(l => /Period from \S+ to 04\/08\/1972/.test(l)), inv19 && inv19.lines);
    rec.end(ok16 ? 'MATCH' : 'MISMATCH', has(g2.messages, 'Successfully generated invoice') ? 'SUCCESS' : 'FAILURE');

    rec.begin('TC-JB-17', 'CSS.R3', 'DB-B');
    const g17 = await generateInvoice(page, rec, 16000005);
    const inv17 = await invoiceOfOrder(page, rec, 16000005);
    rec.ev('messages', g17.messages); rec.ev('invoice', inv17); rec.ev('log', g17.log.filter(l => /sbp/.test(l)));
    const s17 = rec.check('message "Successfully generated invoice"', has(g17.messages, 'Successfully generated invoice'), g17.messages);
    const ok17 = rec.check('product line "Period from 02/01/1972"', !!inv17 && has(inv17.lines, 'Period from 02/01/1972'), inv17 && inv17.lines);
    rec.end(ok17 ? 'MATCH' : 'MISMATCH', s17 ? 'SUCCESS' : 'FAILURE');
  } finally {
    rec.save(); await ctx.b.close().catch(() => {}); await L.stopJB();
  }
  return rec;
}

function notExecuted(dir) {
  const r = [
    { tc: 'TC-JB-07', rule: 'ACV.R2', db: 'none', decision: 'NOT EXECUTED', workflow: 'NOT EXECUTED',
      notes: ['No BRIDGE database verifies this rule. The Aging screen has no Welcome Message field (hidden field, always filled), so a tester cannot leave it empty.'] },
    { tc: 'TC-JB-08', rule: 'ACV.R5', db: 'none', decision: 'NOT EXECUTED', workflow: 'NOT EXECUTED', notes: ['No BRIDGE database verifies this rule.'] }];
  fs.writeFileSync(`${dir}/not_executed.json`, JSON.stringify(r, null, 1));
}

if (require.main === module) (async () => {
  const which = (process.argv[2] || 'all').toUpperCase();
  const done = [];
  if (which === 'A' || which === 'ALL') done.push(await sessionA());
  if (which === 'B' || which === 'ALL') done.push(await sessionB());
  for (const r of done) {
    notExecuted(r.dir);
    console.log(`\n${r.session}: ${r.dir}`);
    for (const x of r.results) console.log(`  ${x.tc.padEnd(14)} ${x.rule.padEnd(28)} decision ${x.decision.padEnd(18)} workflow ${x.workflow}`);
  }
})().catch(async e => { console.error(e); await L.stopJB().catch(() => {}); process.exit(1); });
