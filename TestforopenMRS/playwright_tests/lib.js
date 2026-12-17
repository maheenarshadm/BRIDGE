// Screen steps of the OpenMRS (C03) UI validation, legacy UI (openmrs-module-legacyui @d398cbd).
// New-system package version: the OpenMRS URL and the admin login come from ../config.json.
// Every step goes through the browser as a user would: menus, search boxes, result lists, buttons.
// Internal ids are used only to pick the right element when the screen shows several identical rows
// (program rows, observation links); the step text then names what the user sees.
import fs from 'node:fs'
import path from 'node:path'

// config.json (package root): openmrs_url, admin_user, admin_password or admin_password_env
export const CONFIG = JSON.parse(fs.readFileSync(new URL('../config.json', import.meta.url), 'utf8'))
export const BASE = CONFIG.openmrs_url.replace(/\/+$/, '')

export function credentials() {
  const password = CONFIG.admin_password || process.env[CONFIG.admin_password_env || '']
  if (!password) throw new Error(`no admin password: set admin_password or the environment variable ${CONFIG.admin_password_env}`)
  return { user: CONFIG.admin_user, password }
}

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

// A recorder for one group of cases (one Save): numbered steps, screenshots, alerts.
export class Recorder {
  constructor(page, dir, prefix) {
    this.page = page; this.dir = dir; this.prefix = prefix
    this.steps = []; this.shots = []; this.alerts = []; this.n = 0
    fs.mkdirSync(dir, { recursive: true })
  }

  async shot(label) {
    const file = `${this.prefix}_${String(this.shots.length + 1).padStart(2, '0')}_${label.replace(/[^A-Za-z0-9]+/g, '_')}.png`
    await this.page.screenshot({ path: path.join(this.dir, file), fullPage: true }).catch(() => {})
    this.shots.push(file)
    return file
  }

  async step(text, fn, { shot } = {}) {
    this.n += 1
    const s = { n: this.n, text, ok: true }
    this.steps.push(s)
    try {
      await fn()
      if (shot) s.shot = await this.shot(shot)
    } catch (e) {
      s.ok = false
      s.error = String(e.message || e).split('\n')[0].slice(0, 300)
      s.shot = await this.shot(`step${this.n}_failed`)
      throw e
    }
  }
}

export async function settle(page, ms = 800) {
  await page.waitForLoadState('load').catch(() => {})
  await page.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => {})
  await page.waitForTimeout(ms)
}

async function submitAndWait(page, locator) {
  await Promise.all([page.waitForNavigation({ waitUntil: 'load', timeout: 120000 }), locator.click()])
  await settle(page)
}

export async function login(page, rec) {
  const c = credentials()
  await rec.step('Open the OpenMRS login page, enter the administrator user name and password, click Log In.', async () => {
    await page.goto(`${BASE}/login.htm`)
    await page.locator('input[name=uname]').fill(c.user)
    await page.locator('input[name=pw]').fill(c.password)
    await submitAndWait(page, page.locator('input[type=submit]').first())
    if (await page.locator('input[name=pw]').count()) throw new Error('still on the login page')
  }, { shot: 'logged_in' })
}

export async function rebuildIndex(page, rec) {
  await rec.step('Click Administration, then Search Index (Maintenance), then Rebuild Search Index; wait for "Completed".', async () => {
    await page.getByRole('link', { name: 'Administration', exact: true }).first().click(); await settle(page)
    await page.getByRole('link', { name: 'Search Index', exact: true }).first().click(); await settle(page)
    await page.locator('input[value*="ebuild"], button:has-text("ebuild")').first().click()
    for (let i = 0; i < 180; i++) {
      await page.waitForTimeout(2000)
      if (/Completed Rebuilding/i.test(await page.locator('body').innerText())) return
    }
    throw new Error('search index rebuild did not complete in 6 minutes')
  }, { shot: 'index_rebuilt' })
}

// Types a name into an openmrsSearch box, shows 100 rows, waits for the exact cell.
async function searchExact(page, box, phrase, cellText) {
  await box.pressSequentially(phrase, { delay: 80 })
  const len = page.locator('select[name$="_length"]').first()
  await len.waitFor({ timeout: 30000 })
  await len.selectOption('100')
  const cell = page.getByRole('cell', { name: cellText, exact: true }).first()
  await cell.waitFor({ timeout: 30000 })
  return cell
}

export async function openPerson(page, rec, family) {
  await rec.step('Click Administration, then Manage Persons.', async () => {
    await page.getByRole('link', { name: 'Administration', exact: true }).first().click(); await settle(page)
    await page.getByRole('link', { name: 'Manage Persons', exact: true }).first().click(); await settle(page)
  })
  let cell
  await rec.step(`In "Person Name" type "Bridge ${family}", show 100 entries and wait for the results.`, async () => {
    cell = await searchExact(page, page.locator('input[type=text]').first(), `Bridge ${family}`, family)
  }, { shot: 'person_results' })
  await rec.step(`Click the row with family name ${family}.`, async () => {
    await cell.click(); await page.waitForURL(/person\.form/, { timeout: 30000 }); await settle(page)
  }, { shot: 'person_form' })
}

export async function savePerson(page, rec) {
  await rec.step('Click Save Person (nothing changed).', async () => {
    await submitAndWait(page, page.locator('input[type=submit][value="Save Person"]').first())
  }, { shot: 'person_saved' })
}

export async function openPatientDashboard(page, rec, family) {
  await rec.step('Click Find/Create Patient.', async () => {
    await page.getByRole('link', { name: 'Find/Create Patient', exact: true }).first().click()
    await page.waitForURL(/findPatient/); await settle(page)
  })
  let cell
  await rec.step(`In "Patient Identifier or Patient Name" type "Bridge ${family}", show 100 entries and wait for the results.`, async () => {
    cell = await searchExact(page, page.locator('input[type=text]').first(), `Bridge ${family}`, family)
  }, { shot: 'patient_results' })
  await rec.step(`Click the row with family name ${family} (the patient dashboard opens).`, async () => {
    await cell.click(); await page.waitForURL(/patientDashboard/, { timeout: 30000 }); await settle(page)
  }, { shot: 'dashboard' })
}

export async function editAndSavePatient(page, rec) {
  await rec.step('Open the Demographics tab and click "Edit this Patient (Short Form)".', async () => {
    await page.getByRole('link', { name: 'Demographics', exact: true }).first().click(); await page.waitForTimeout(800)
    await page.locator('a[href*="shortPatientForm"]:visible').first().click()
    await page.waitForURL(/shortPatientForm/, { timeout: 30000 }); await settle(page)
  }, { shot: 'patient_form' })
  await rec.step('Click Save (nothing changed).', async () => {
    await submitAndWait(page, page.locator('input[type=submit][value="Save"]').first())
  }, { shot: 'patient_saved' })
}

// IUC.R3: re-enter the identifier the patient already has (same value, type and location as the row the form shows).
export async function addSameIdentifierAndSave(page, rec) {
  await rec.step('Open the Demographics tab and click "Edit this Patient (Short Form)".', async () => {
    await page.getByRole('link', { name: 'Demographics', exact: true }).first().click(); await page.waitForTimeout(800)
    await page.locator('a[href*="shortPatientForm"]:visible').first().click()
    await page.waitForURL(/shortPatientForm/, { timeout: 30000 }); await settle(page)
  }, { shot: 'patient_form' })
  const shown = await page.evaluate(() => {
    const q = (n) => document.querySelector(`[name="identifiers[0].${n}"]`)
    return { rows: document.querySelectorAll('select[name$="].identifierType"]').length,
      identifier: q('identifier')?.value, type: q('identifierType')?.value, location: q('location')?.value,
      typeName: q('identifierType')?.selectedOptions[0]?.text, locationName: q('location')?.selectedOptions[0]?.text }
  })
  await rec.step(`Click "Add Identifier"; type "${shown.identifier}", type "${shown.typeName}", location ` +
    `"${shown.locationName}" (the same as the identifier the form shows).`, async () => {
    await page.locator('input[type=button][value="Add Identifier"]').first().click()
    const row = page.locator('tr[id^="identifiers["]:visible').last()
    await row.locator('input[type=text][name$="].identifier"]').fill(shown.identifier)
    await row.locator('select[name$="].identifierType"]').selectOption(shown.type)
    const loc = row.locator('select[name$="].location"]')
    if (await loc.isVisible()) await loc.selectOption(shown.location)
  }, { shot: 'identifier_added' })
  await rec.step('Click Save.', async () => {
    await submitAndWait(page, page.locator('input[type=submit][value="Save"]').first())
  }, { shot: 'after_save' })
  return { form_shows: shown }
}

export async function saveProgram(page, rec, t) {
  let row
  await rec.step('Click the Overview tab.', async () => {
    await page.getByRole('link', { name: 'Overview', exact: true }).first().click(); await page.waitForTimeout(1000)
  })
  await rec.step(`In the Programs box, click the name of program enrolment ${t.program_row} of ${t.program_rows} (an edit window opens).`, async () => {
    const links = page.locator('a[href^="javascript:showEditPatientProgramPopup"]')
    const hrefs = await links.evaluateAll((es) => es.map((e) => e.getAttribute('href')))
    row = hrefs.findIndex((h) => h.includes(`(${t.patient_program_id})`))
    if (row < 0) throw new Error('program enrolment not on the dashboard')
    await links.nth(row).click()
    await page.locator('#editPatientProgramPopup').waitFor({ state: 'visible', timeout: 20000 })
    await page.waitForFunction(() => !/Loading/i.test(document.getElementById('programNameElement')?.innerText || 'Loading'), null, { timeout: 20000 })
  }, { shot: 'program_popup' })
  let outcome = 'none'
  await rec.step('Click Save in the edit window (nothing changed); wait for the page to reload or for an error box.', async () => {
    await page.evaluate(() => { window.__bridgeMarker = 1 })
    const before = rec.alerts.length
    await page.locator('#editPatientProgramPopup input[type=button][value="Save"]').click()
    for (let i = 0; i < 40; i++) {
      await page.waitForTimeout(500)
      if (rec.alerts.length > before) { outcome = 'alert'; break }
      const m = await page.evaluate(() => window.__bridgeMarker).catch(() => 'navigating')
      if (m === undefined) { outcome = 'reload'; break }
      // a refused save comes back as the legacy UI's error box ("A javascript error has occurred: ...")
      if (await page.getByText(/A javascript error has occurred/).first().isVisible().catch(() => false)) { outcome = 'error box'; break }
    }
    await settle(page)
  }, { shot: 'program_saved' })
  return { outcome, row: row + 1 }
}

async function openConceptBySearch(page, rec, name) {
  await rec.step('Click Dictionary.', async () => {
    await page.locator('a').filter({ hasText: /^(Dictionary|Diccionario)$/ }).first().click(); await settle(page)
  })
  let cell
  await rec.step(`In "Find a concept" type "${name}", show 100 entries and wait for the results.`, async () => {
    await page.locator('input[type=text]').first().pressSequentially(name, { delay: 80 })
    const len = page.locator('select[name$="_length"]').first()
    await len.waitFor({ timeout: 30000 }); await len.selectOption('100')
    cell = page.locator('table tbody tr td').filter({ hasText: new RegExp(`^${esc(name)}(\\s|$)`) }).first()
    await cell.waitFor({ timeout: 30000 })
  }, { shot: 'concept_results' })
  await rec.step(`Click the result "${name}" (the concept page opens).`, async () => {
    await cell.click(); await page.waitForURL(/concept\.(htm|form)/, { timeout: 30000 }); await settle(page)
  }, { shot: 'concept_view' })
}

export async function openConcept(page, rec, t) {
  if (t.how === 'spanish') {
    await rec.step('Click "Spanish" at the bottom of the page (the concept has Spanish names only).', async () => {
      await page.getByRole('link', { name: 'Spanish', exact: true }).first().click(); await settle(page)
    })
    await openConceptBySearch(page, rec, t.name)
    await rec.step('Click "English (United States)" at the bottom of the page (the same concept page, in English).', async () => {
      await page.getByRole('link', { name: 'English (United States)', exact: true }).first().click(); await settle(page)
    }, { shot: 'concept_view_en' })
  } else {
    await openConceptBySearch(page, rec, t.name)
    if (t.how === 'next') {
      const n = t.steps || 1
      for (let i = 1; i <= n; i++) {
        const what = i === n ? 'the case concept, no English name' : 'a concept with no English name; not the case concept yet'
        await rec.step(`Click "Next" at the top of the concept page (the next concept in the dictionary: ${what}).`, async () => {
          await page.getByRole('link', { name: 'Next', exact: true }).first().click(); await settle(page)
        }, { shot: n === 1 ? 'concept_next' : `concept_next_${i}` })
      }
    }
  }
  const heading = await page.locator('body').innerText()
  if (!t.names.some((n) => heading.includes(n))) throw new Error(`the concept page shows none of the case concept's names`)
}

export async function editAndSaveConcept(page, rec) {
  await rec.step('Click Edit at the top of the concept page.', async () => {
    await page.getByRole('link', { name: 'Edit', exact: true }).first().click()
    await page.waitForURL(/concept\.form/, { timeout: 30000 }); await settle(page)
  }, { shot: 'concept_form' })
  await rec.step('Click Save Concept (nothing changed).', async () => {
    await submitAndWait(page, page.locator('input[type=submit][name=action][value="Save Concept"]').first())
  }, { shot: 'concept_saved' })
}

async function pickAutocomplete(page, box, phrase, matchRe) {
  await box.pressSequentially(phrase, { delay: 80 })
  const item = page.locator('ul.ui-autocomplete li:visible').filter({ hasText: matchRe }).first()
  await item.waitFor({ timeout: 30000 })
  await item.click()
  await page.waitForTimeout(800)
}

export async function addObservation(page, rec, t) {
  await rec.step('Click Administration, then Manage Observations, then Add Observation.', async () => {
    await page.getByRole('link', { name: 'Administration', exact: true }).first().click(); await settle(page)
    await page.getByRole('link', { name: 'Manage Observations', exact: true }).first().click(); await settle(page)
    await page.getByRole('link', { name: 'Add Observation', exact: true }).first().click(); await settle(page)
  })
  await rec.step(`Person: type "Bridge ${t.family}" and pick "Bridge ${t.family}" from the list.`, async () => {
    await pickAutocomplete(page, page.locator('#person_id_selection'), `Bridge ${t.family}`, new RegExp(`\\b${t.family}\\b`))
  })
  await rec.step(`Observation Date: type ${t.date}.`, async () => {
    await page.locator('input[name=obsDatetime]').fill(t.date); await page.waitForTimeout(400); await page.keyboard.press('Escape')
  })
  await rec.step(`Question Concept: type "${t.concept_name}" and pick it from the list.`, async () => {
    await pickAutocomplete(page, page.locator('#conceptId_selection'), t.concept_name, new RegExp(`${esc(t.concept_name)}(?!\\d)`))
    await page.waitForTimeout(800)
  }, { shot: 'obs_concept' })
  if (t.value === null || t.value === undefined) {
    await rec.step(`Leave the ${t.datatype} answer empty (the generated value is empty).`, async () => {
      // answer rows of the legacy observation form (obsForm.jsp): one per datatype
      const ROW = { Boolean: 'valueBooleanRow', Coded: 'valueCodedRow', Date: 'valueDateRow', Datetime: 'valueDatetimeRow',
        Time: 'valueTimeRow', Numeric: 'valueNumericRow', Text: 'valueTextRow' }
      const id = ROW[t.datatype]
      if (id && !(await page.locator(`#${id}`).isVisible())) throw new Error(`the ${t.datatype} answer row is not shown`)
    }, { shot: 'obs_filled' })
  } else {
    await rec.step(`Numeric Answer: type ${t.value}.`, async () => {
      await page.locator('input[name=valueNumeric]:visible').first().fill(String(t.value))
    }, { shot: 'obs_filled' })
  }
  await rec.step('Click Save Observation.', async () => {
    await submitAndWait(page, page.locator('input[name=saveObs]').first())
  }, { shot: 'obs_saved' })
}

export async function editObservation(page, rec, t) {
  await rec.step('Click Administration, then Manage Observations.', async () => {
    await page.getByRole('link', { name: 'Administration', exact: true }).first().click(); await settle(page)
    await page.getByRole('link', { name: 'Manage Observations', exact: true }).first().click(); await settle(page)
  })
  await rec.step(`Person: type "Bridge ${t.family}", pick it from the list and click Search.`, async () => {
    await pickAutocomplete(page, page.locator('#personId_selection'), `Bridge ${t.family}`, new RegExp(`\\b${t.family}\\b`))
    await page.locator('input[type=button][value="Search"]').first().click()
    await page.locator(`a[href*="obs.form?obsId=${t.obs_id}"]`).first().waitFor({ timeout: 30000 })
  }, { shot: 'obs_list' })
  await rec.step(`Click the value link of the observation of "${t.concept_name}" dated ${t.date}.`, async () => {
    await page.locator(`a[href*="obs.form?obsId=${t.obs_id}"]`).first().click()
    await page.waitForURL(/obs\.form\?obsId=/, { timeout: 60000 }); await settle(page)
  }, { shot: 'obs_form' })
  await rec.step('Edit Reason: type "BRIDGE validation"; click Save Observation.', async () => {
    await page.locator('[name=editReason]').first().fill('BRIDGE validation')
    await submitAndWait(page, page.locator('input[name=saveObs]').first())
  }, { shot: 'obs_saved' })
}

// What the page shows after the Save: message boxes, field errors, whole text, crash page and its stack.
export async function capture(page) {
  const url = page.url()
  const body = await page.locator('body').innerText().catch(() => '')
  // visible message boxes only (the legacy UI keeps hidden error boxes on every page)
  const boxes = await page.evaluate(() => [...document.querySelectorAll('#openmrs_error, #openmrs_msg, #openmrs_dwr_error, .error, span.error, div.error, .errors')]
    .filter((e) => e.checkVisibility ? e.checkVisibility() : e.offsetParent !== null)
    .map((e) => e.innerText.trim()).filter(Boolean)).catch(() => [])
  // field errors the page renders in a row it keeps hidden (evidence only; the verdict uses what is visible)
  const hidden = await page.evaluate(() => [...document.querySelectorAll('span.error')]
    .filter((e) => !(e.checkVisibility ? e.checkVisibility() : e.offsetParent !== null) && e.textContent.trim())
    .map((e) => ({ row: e.closest('tr')?.id || '', text: e.textContent.trim() }))).catch(() => [])
  const crash = /Show Stack Trace/.test(body) || /uncaughtException/i.test(url)
  let stack = null
  if (crash) {
    const all = await page.evaluate(() => document.body.textContent).catch(() => '')
    const exc = (all.match(/[a-z]+(?:\.[a-zA-Z_$][\w$]*)+(?:Exception|Error)\b[^\n]{0,300}/g) || []).slice(0, 4)
    const frames = (all.match(/org\.openmrs[\w.$]*\([\w.]+:\d+\)/g) || []).filter((f) => !/aop\.|Proxy|filter\./.test(f)).slice(0, 15)
    stack = { exceptions: exc, frames }
  }
  return { url, body: body.slice(0, 8000), boxes, hidden, crash, stack }
}
