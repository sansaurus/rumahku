// Phone-size screenshots of the seeded demo household for the promo video,
// plus bounding boxes of key elements so the video can point at real UI.
const { chromium } = require('playwright')
const fs = require('fs')
const BASE = 'http://localhost:5173'
const OUT = process.env.OUT
const DATA = process.env.DATA
const demo = JSON.parse(fs.readFileSync(require('path').join(__dirname, 'demo-users.json'), 'utf8'))
fs.mkdirSync(OUT, { recursive: true })
const errors = []
const screens = {}

async function session(browser, user) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3 })
  const page = await ctx.newPage()
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(`${BASE}/login`)
  await page.getByLabel('E-mail').fill(user.email)
  await page.getByLabel('Password', { exact: true }).fill(demo.PW)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await page.waitForURL(BASE + '/')
  return page
}

async function shot(page, name, { path, ready, full = false, boxes = {}, before, scrollTo } = {}) {
  if (path) await page.goto(BASE + path)
  if (ready) await page.getByText(ready, { exact: false }).first().waitFor({ timeout: 15000 })
  if (before) await before()
  await page.waitForTimeout(1200)
  if (scrollTo) await page.getByText(scrollTo).first().evaluate((el) => { const r = el.getBoundingClientRect(); window.scrollTo(0, window.scrollY + r.top - 90) })
  else await page.evaluate(() => window.scrollTo(0, 0))
  await page.waitForTimeout(400)
  const out = {}
  for (const [key, loc] of Object.entries(boxes)) {
    const b = await loc(page).first().boundingBox()
    if (!b) throw new Error(`no box for ${name}.${key}`)
    out[key] = [b.x, b.y, b.width, b.height].map((v) => Math.round(v))
  }
  await page.screenshot({ path: `${OUT}/${name}.png`, fullPage: full })
  const h = full ? await page.evaluate(() => document.documentElement.scrollHeight) : 844
  screens[name] = { src: `images/screens/${name}.png`, width: 390, height: h, boxes: out }
  console.log('shot', name, JSON.stringify(out))
}

const t = (s, exact = false) => (p) => p.getByText(s, { exact })

;(async () => {
  const browser = await chromium.launch()
  const [amir, siti] = demo.users
  const p = await session(browser, amir)
  await shot(p, 'dashboard', { path: '/', ready: 'Buang sampah', boxes: { chores: t('Pending chores'), bills: t('Upcoming bills'), expenses: t('Expenses this month'), today: t("Today's chores"), bell: (p) => p.getByRole('button', { name: /notification/i }) } })
  await shot(p, 'dashboard-2', { scrollTo: 'Upcoming events', boxes: { events: t('Upcoming events') } })
  await shot(p, 'groceries', { path: '/groceries', ready: 'Susu segar', boxes: { bawang: t('Bawang merah'), telur: t('Telur ayam'), live: t('Live', true), add: (p) => p.getByPlaceholder(/Add an item/), shopping: t('Shopping mode') } })
  await shot(p, 'chores', { path: '/chores', ready: 'Buang sampah', boxes: { sampah: t('Buang sampah'), everyday: t('Every day'), high: t('High', true), dueToday: t('Due today') } })
  await shot(p, 'calendar', { path: '/calendar', before: async () => { await p.getByText('Month', { exact: true }).first().click(); await p.waitForTimeout(1500) }, boxes: { title: t('December 2026') } })
  await shot(p, 'pantry', { path: '/pantry', ready: 'Sos cili', boxes: { expired: t('Expired · 1'), soon: t('Expiring within 3 days'), sos: t('Sos cili'), stepper: (p) => p.getByRole('button', { name: /Add one/ }) } })
  await shot(p, 'inventory', { path: '/inventory', ready: 'Daikin', boxes: { total: t('Total value'), aircond: t('Aircond bilik utama') } })
  await p.getByText('Aircond bilik utama').first().click()
  await shot(p, 'inventory-detail', { ready: 'Servis aircond', boxes: { warranty: t('Under warranty'), until: t('Warranty until') } })
  await shot(p, 'maintenance', { path: '/maintenance', ready: 'Servis aircond', boxes: { servis: t('Servis aircond'), dueSoon: t('Due soon', true), log: (p) => p.getByRole('button', { name: 'Log service' }).nth(1) } })
  await shot(p, 'bills', { path: '/bills', ready: 'Bil TNB', boxes: { tnb: t('Bil TNB'), markPaid: (p) => p.getByRole('button', { name: /Mark paid/ }), due30: t('Due in 30 days') } })
  await shot(p, 'expenses', { path: '/expenses', ready: 'Mydin', boxes: { owed: t('You are owed'), mydin: t('Barang dapur Mydin'), share: t('Your share') } })
  await shot(p, 'members', { path: '/members', ready: 'Siti Aminah', boxes: { invite: t('Invite member'), members: t('Members ·') } })
  await p.getByText('Invite member').first().click()
  await p.getByLabel('E-mail address').fill('tok.wan@example.com')
  await p.getByLabel('E-mail address').press('Enter')
  await shot(p, 'invite-code', { ready: 'Invitation created', boxes: { dialog: (p) => p.getByRole('dialog') } })
  await p.goto(BASE + '/')
  await p.getByText('Buang sampah').first().waitFor()
  await p.getByRole('button', { name: /notification/i }).first().click()
  await shot(p, 'notifications', { ready: 'Reminders', boxes: { panel: t('Reminders', true), sos: t('Sos cili'), tnb: t('Bil TNB') } })
  const s = await session(browser, siti)
  await shot(s, 'groceries-siti', { path: '/groceries', ready: 'Susu segar', boxes: { bawang: t('Bawang merah'), live: t('Live', true) } })
  await shot(s, 'expenses-siti', { path: '/expenses', ready: 'Mydin', boxes: { owed: t('You are owed') } })
  await browser.close()
  fs.writeFileSync(DATA, JSON.stringify(screens, null, 2) + '\n')
  console.log('errors', errors)
})().catch((e) => { console.error(e); process.exit(1) })
