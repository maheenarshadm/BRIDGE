// Shared Playwright steps for the Spree test plan on database TP-A. The step functions are those of the
// recorded TP-A run (frontend/run_frontend.mjs), unchanged. Settings come from ../config.json and the test cases
// from ../work/testdata.json (written by attach_db.py). run(pattern) runs the test cases whose id matches pattern
// and writes ../results/<timestamp>/observations.json and screens/ (a screenshot per step).
import { createRequire } from 'node:module'
import fs from 'node:fs'
import path from 'node:path'

const HERE = import.meta.dirname
const PKG = path.dirname(HERE)
const CFG = JSON.parse(fs.readFileSync(path.join(PKG, 'config.json'), 'utf8'))
const require = createRequire(CFG.playwright_package_json)
const { chromium } = require('@playwright/test')

const DASH = CFG.dashboard_url
const SHOP = CFG.storefront_url
const td = JSON.parse(fs.readFileSync(path.join(PKG, 'work', 'testdata.json'), 'utf8'))
const rep = td.rep
const credFile = path.isAbsolute(CFG.credentials_file) ? CFG.credentials_file : path.join(PKG, CFG.credentials_file)
const cred = JSON.parse(fs.readFileSync(credFile, 'utf8'))
const stamp = new Date().toISOString().replace(/[-:]/g, '').replace('T', '-').slice(0, 15)
const OUT = path.join(PKG, 'results', stamp)

const results = []
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a)
const clean = (s) => (s || '').replace(/\s+/g, ' ').trim()

async function shot(page, c, n, label) {
  const file = `${c.id}_${n}_${label}.png`
  await page.screenshot({ path: path.join(OUT, 'screens', file), fullPage: true })
  c.evidence.push(file)
}

// ------------------------------------------------------------------------------------------ dashboard
async function login(page) {
  await page.goto(`${DASH}/login`)
  await page.getByLabel(/email/i).fill(cred.email)
  await page.getByLabel(/password/i).fill(cred.password)
  await page.getByRole('button', { name: /sign in|log in/i }).click()
  await page.waitForURL((u) => /\/store_[A-Za-z0-9]+/.test(u.pathname), { timeout: 60000 })
  return new URL(page.url()).pathname.split('/')[1]
}

async function openOrder(page, store, number) {
  await page.goto(`${DASH}/${store}/orders/drafts`)
  const search = page.getByRole('searchbox', { name: /search by number/i })
  await search.waitFor({ timeout: 60000 })
  await search.fill(number)
  const link = page.getByRole('link', { name: `#${number}`, exact: true })
  await link.waitFor({ timeout: 30000 })
  await link.click()
  await page.getByRole('heading', { level: 1, name: number, exact: true }).waitFor({ timeout: 30000 })
  await page.waitForLoadState('networkidle').catch(() => {})
}

function codeBlock(page) {
  return page.locator("xpath=//span[normalize-space()='Discount code']/ancestor::div[contains(@class,'justify-between')][1]")
}

async function readOrder(page, code) {
  await page.waitForLoadState('networkidle').catch(() => {})
  await page.waitForTimeout(800)
  const block = clean(await codeBlock(page).innerText())
  const rows = []
  const table = page.getByRole('table').filter({ has: page.getByRole('columnheader', { name: 'Code', exact: true }) })
  if (await table.count()) {
    for (const row of await table.first().getByRole('row').all()) {
      const cells = (await row.getByRole('cell').allInnerTexts()).map(clean)
      if (cells.length >= 4) rows.push({ description: cells[0], source: cells[1], code: cells[2], amount: cells[3] })
    }
  }
  const main = clean(await page.locator('main').innerText())
  const summary = (main.match(/Subtotal .*?Total \S+/) || [''])[0]
  return {
    discount_code_block: block,
    pending_hint: /applies once the order qualifies/i.test(block),
    coupon_rows: rows.filter((r) => r.code.toLowerCase() === (code || '').toLowerCase()),
    discount_rows: rows,
    summary,
  }
}

async function applyCoupon(page, code) {
  await codeBlock(page).getByRole('button', { name: 'Apply' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.waitFor()
  await dialog.getByLabel('Code').fill(code)
  const resp = page.waitForResponse((r) => r.url().includes('/discount_codes') && r.request().method() === 'POST', { timeout: 60000 }).catch(() => null)
  await dialog.getByRole('button', { name: 'Apply', exact: true }).click()
  await resp
  const error = dialog.locator('p.text-destructive')
  const outcome = await Promise.race([
    dialog.waitFor({ state: 'hidden', timeout: 30000 }).then(() => 'closed'),
    error.waitFor({ timeout: 30000 }).then(() => 'error'),
  ]).catch(() => 'timeout')
  return { outcome, error: outcome === 'error' ? clean(await error.innerText()) : null }
}

async function removeCoupon(page) {
  const btn = codeBlock(page).getByRole('button', { name: 'Remove' })
  if (!(await btn.count())) return 'nothing to remove'
  await btn.click()
  const confirm = page.getByRole('alertdialog').or(page.getByRole('dialog'))
  const resp = page.waitForResponse((r) => r.url().includes('/discount_codes/') && r.request().method() === 'DELETE', { timeout: 60000 }).catch(() => null)
  await confirm.getByRole('button', { name: 'Remove' }).click()
  await resp
  await page.waitForLoadState('networkidle').catch(() => {})
  await page.waitForTimeout(800)
  return clean(await codeBlock(page).innerText())
}

async function dashboardCoupon(page, store, c) {
  await openOrder(page, store, c.order_number)
  c.steps.push(`Dashboard: Orders > Draft Orders, search "${c.order_number}", open order ${c.order_number}`)
  c.before = await readOrder(page, c.coupon)
  await shot(page, c, 1, 'order')
  c.steps.push(`Discounts & Credit > Discount code > Apply; enter "${c.coupon}"; Apply`)
  const r = await applyCoupon(page, c.coupon)
  await page.waitForTimeout(1000)
  await shot(page, c, 2, 'after_apply')
  if (r.outcome !== 'closed') {
    c.observed = { dialog_outcome: r.outcome, dialog_error: r.error, ...(await readOrder(page, c.coupon)) }
    await page.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click().catch(() => {})
  } else {
    c.observed = { dialog_outcome: 'closed', dialog_error: null, ...(await readOrder(page, c.coupon)) }
    c.steps.push('Clean-up: Discount code > Remove > confirm')
    c.cleanup = await removeCoupon(page)
    await shot(page, c, 3, 'after_remove')
  }
}

async function dashboardVolume(page, store, c) {
  await openOrder(page, store, c.order_number)
  c.steps.push(`Dashboard: Orders > Draft Orders, search "${c.order_number}", open order ${c.order_number}`)
  const itemLine = async () => (clean(await page.locator('main').innerText()).match(/AT product 10\.00 \S+ \$[\d,.]+ × \d+/) || [''])[0]
  c.before = { item_line: await itemLine() }
  await shot(page, c, 1, 'order')
  await page.getByRole('link', { name: 'Edit order' }).click()
  await page.getByRole('heading', { level: 1, name: 'Edit order' }).waitFor()
  c.steps.push('Edit order > Items: "Reset … to catalog price" on the generated line item; Save')
  const reset = page.getByRole('button', { name: /^Reset .* to catalog price$/ })
  await reset.first().click()
  await shot(page, c, 2, 'reset_staged')
  const saved = page.waitForResponse((r) => /\/api\/v3\/admin\/orders\/[^/]+$/.test(new URL(r.url()).pathname) && r.request().method() === 'PATCH', { timeout: 60000 }).catch(() => null)
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await saved
  await page.waitForLoadState('networkidle').catch(() => {})
  await page.waitForTimeout(2000)
  if (!(await page.getByRole('heading', { level: 1, name: c.order_number, exact: true }).count())) {
    await openOrder(page, store, c.order_number)
  }
  c.observed = { item_line: await itemLine() }
  await shot(page, c, 3, 'after_save')
}

// A generated order-promotion link: the admin adds the order's item on screen; saving makes Spree recalculate
// the order and decide whether the linked promotion applies to it.
async function dashboardLinkedPromotion(page, store, c) {
  await openOrder(page, store, c.order_number)
  c.steps.push(`Dashboard: Orders > Draft Orders, search "${c.order_number}", open order ${c.order_number}`)
  c.before = await readOrder(page, c.coupon)
  await shot(page, c, 1, 'order')
  await page.getByRole('link', { name: 'Edit order' }).click()
  await page.getByRole('heading', { level: 1, name: 'Edit order' }).waitFor()
  c.steps.push(`Edit order > Add product: search "${c.add_sku}", pick it, quantity 1, Add; Save`)
  await page.getByRole('button', { name: 'Add product' }).click()
  const sheet = page.getByRole('dialog')
  const found = page.waitForResponse((r) => r.url().includes('/api/v3/admin/variants') &&
    decodeURIComponent(r.url()).includes(c.add_sku), { timeout: 60000 })
  await sheet.getByPlaceholder(/product name or SKU/i).fill(c.add_sku)
  await found
  await sheet.getByRole('button', { name: new RegExp(c.add_sku) }).click()
  await sheet.getByRole('button', { name: 'Add', exact: true }).click()
  await shot(page, c, 2, 'item_staged')
  const saved = page.waitForResponse((r) => /\/api\/v3\/admin\/orders\/[^/]+$/.test(new URL(r.url()).pathname) && r.request().method() === 'PATCH', { timeout: 60000 }).catch(() => null)
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await saved
  await page.waitForLoadState('networkidle').catch(() => {})
  await page.waitForTimeout(2000)
  if (!(await page.getByRole('heading', { level: 1, name: c.order_number, exact: true }).count())) {
    await openOrder(page, store, c.order_number)
  }
  c.steps.push('Reload the order page (so every card shows data fetched after the save)')
  await page.reload()
  await page.getByRole('heading', { level: 1, name: c.order_number, exact: true }).waitFor({ timeout: 60000 })
  await page.waitForLoadState('networkidle').catch(() => {})
  await page.waitForTimeout(1500)
  c.observed = await readOrder(page, c.coupon)
  c.observed.promotions_line = (c.observed.summary.match(/Promotions -?\$[\d,.]+/) || [''])[0]
  await shot(page, c, 3, 'after_save')
}

// ----------------------------------------------------------------------------------------- storefront
// The storefront calls Spree from its Next.js server, not from the browser, so the browser cannot see those
// requests. Spree's own request log shows what the storefront sent and the status Spree answered.
const DEVLOG = CFG.spree_log_file || ''
function serverLog(from) {
  if (!DEVLOG || !fs.existsSync(DEVLOG)) return []
  const fd = fs.openSync(DEVLOG, 'r')
  const size = fs.fstatSync(fd).size
  const buf = Buffer.alloc(Math.max(0, size - from))
  fs.readSync(fd, buf, 0, buf.length, from)
  fs.closeSync(fd)
  const lines = buf.toString('utf8').replace(/\x1b\[[0-9;]*m/g, '').split(/\r?\n/)
  const out = []
  for (const l of lines) {
    const m = l.match(/Started (POST|PATCH|DELETE) "(\/api\/v3\/store[^"]*)"/)
    if (m) out.push(`${m[1]} ${m[2].replace(/\/carts\/[^/]+/, '/carts/:id')}`)
    const k = l.match(/^Completed (\d{3}) /)
    if (k && out.length && !/ -> \d{3}$/.test(out[out.length - 1])) out[out.length - 1] += ` -> ${k[1]}`
  }
  return out.filter((x) => /discount_codes|gift_cards/.test(x))
}
async function storefrontCoupon(browser, c) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 } })
  const page = await ctx.newPage()
  try {
    c.steps.push(`Storefront (guest): open product "${td.store_product_slug}" (${td.store_item_price.toFixed(2)} USD), Add to Cart`)
    const checkout = page.locator('a[href*="/checkout/"]').first()
    for (let attempt = 1; ; attempt++) {
      await page.goto(`${SHOP}/products/${td.store_product_slug}`)
      await page.getByRole('button', { name: 'Add to Cart' }).waitFor({ timeout: 60000 })
      await page.getByRole('button', { name: 'Add to Cart' }).click()
      try {
        await checkout.waitFor({ timeout: 45000 })
        break
      } catch (e) {
        if (attempt >= 2) throw e
        await shot(page, c, 0, 'cart_not_opened')
        c.steps.push('Retry: the cart did not open within 45 s; reload the product page and Add to Cart again')
      }
    }
    await shot(page, c, 1, 'cart')
    c.steps.push('Cart > Checkout')
    await checkout.click()
    const input = page.getByPlaceholder('Gift card or discount code')
    await input.waitFor({ timeout: 60000 })
    await page.waitForLoadState('networkidle').catch(() => {})
    c.steps.push(`Checkout > "Gift card or discount code": enter "${c.coupon}"; Apply`)
    await input.fill(c.coupon)
    const logStart = (DEVLOG && fs.existsSync(DEVLOG) ? fs.statSync(DEVLOG).size : 0)
    await input.locator('xpath=ancestor::form[1]').getByRole('button', { name: 'Apply' }).click()
    const applied = page.getByRole('button', { name: new RegExp(`^Remove coupon ${c.coupon}$`, 'i') })
    const outcome = await Promise.race([
      applied.waitFor({ timeout: 20000 }).then(() => 'applied'),
      page.getByText(/coupon|code|promotion|expired|limit|eligible|exist|valid|apply/i)
        .and(page.locator('p, [role="alert"]')).filter({ hasNotText: 'Gift card or discount code' })
        .first().waitFor({ timeout: 20000 }).then(() => 'message'),
    ]).catch(() => 'no_message')
    await page.waitForLoadState('networkidle').catch(() => {})
    await page.waitForTimeout(1500)
    const aside = clean(await page.locator('body').innerText())
    const chip = (await applied.count())
      ? clean(await applied.locator('xpath=ancestor::div[contains(@class,"justify-between")][1]').innerText())
      : null
    const form = input.locator('xpath=ancestor::form[1]/..')
    c.observed = {
      outcome: (await applied.count()) ? 'applied' : outcome,
      applied_chip: chip,
      coupon_panel: clean(await form.innerText()),
      summary: (aside.match(/Subtotal.*?Total\s*(USD\s*)?\$[\d,.]+/i) || [''])[0],
      server_log: serverLog(logStart),
    }
    await shot(page, c, 2, 'after_apply')
  } catch (e) {
    try { await page.screenshot({ path: path.join(OUT, 'screens', `${c.id}_error.png`), fullPage: true }); c.evidence.push(`${c.id}_error.png`) } catch {}
    c.storefront_error_shot = true
    throw e
  } finally {
    await ctx.close()
  }
}


// ---------------------------------------------------------------------- run
export async function run(only) {
  fs.mkdirSync(path.join(OUT, 'screens'), { recursive: true })
  const browser = await chromium.launch({ channel: CFG.browser_channel || undefined, headless: true })
  const dctx = await browser.newContext({ viewport: { width: 1440, height: 1000 } })
  const dpage = await dctx.newPage()
  const store = await login(dpage)
  log('dashboard store', store)
  let current = null
  dpage.on('response', async (r) => {
    const c0 = current
    if (!c0) return
    const req = r.request()
    if (!r.url().includes('/api/v3/') || ['GET', 'OPTIONS'].includes(req.method())) return
    let body = ''
    try {
      const j = await r.json()
      body = j?.error ? `error: ${j.error.code || ''} ${j.error.message || ''}` : 'ok'
    } catch {
      body = ''
    }
    c0.api.push({ method: req.method(), path: new URL(r.url()).pathname, status: r.status(), body: clean(body).slice(0, 300) })
  })

  for (const base of td.cases) {
    if (!base.subject || (only && !new RegExp(only).test(base.id))) continue
    const c = { id: base.id, decision: base.decision, rule: base.rule, front_end: base.front_end,
      coupon: base.coupon, order_number: base.order_number, add_sku: base.add_sku, steps: [], evidence: [], api: [] }
    current = c
    const t0 = Date.now()
    log('run', c.id, c.front_end, c.order_number || c.coupon || '')
    try {
      if (c.front_end === 'storefront') await storefrontCoupon(browser, c)
      else if (c.decision === 'VTS') await dashboardVolume(dpage, store, c)
      else if (c.decision === 'CGE') await dashboardLinkedPromotion(dpage, store, c)
      else await dashboardCoupon(dpage, store, c)
    } catch (e) {
      c.error = clean(String(e?.message || e)).slice(0, 500)
      if (!c.storefront_error_shot) try { await dpage.screenshot({ path: path.join(OUT, 'screens', `${c.id}_error.png`), fullPage: true }); c.evidence.push(`${c.id}_error.png`) } catch {}
      log('ERROR', c.id, c.error)
    }
    c.seconds = Math.round((Date.now() - t0) / 100) / 10
    current = null
    results.push(c)
    fs.writeFileSync(path.join(OUT, 'observations.json'), JSON.stringify({ rep, store, stamp, results }, null, 2))
    log('done', c.id, JSON.stringify(c.observed || c.error).slice(0, 220))
  }
  await browser.close()
  log('observations:', path.join(OUT, 'observations.json'))
  return results
}
