/**
 * Optional real-browser smoke test (12 checks): register -> create link ->
 * click the short URL -> stats panel -> dark mode -> pause -> delete -> mobile.
 *
 * It runs the real Express app against the in-memory Supabase double, serves
 * the built frontend, and drives it with Chromium. One process, no servers.
 *
 * Requires (dev-only, not shipped as a dependency):
 *   npm i -D puppeteer-core
 *   a Chromium/Chrome binary, e.g. CHROME_PATH=/usr/bin/chromium
 *
 * Run from the repo root:
 *   cd frontend && VITE_API_URL=http://localhost:5055/api VITE_BASE_URL=http://localhost:5055 \
 *     npx vite build --outDir dist-e2e --emptyOutDir
 *   node backend/tests/e2e/smoke.mjs
 */
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import { execSync } from 'node:child_process'

const API_PORT = 5055
const WEB_PORT = 4173
const DIST = new URL('../../../frontend/dist-e2e/', import.meta.url).pathname

process.env.JWT_SECRET = 'e2e-secret'
process.env.BASE_URL = `http://localhost:${API_PORT}`
process.env.CLIENT_URL = `http://localhost:${WEB_PORT}`

const { createApp } = await import('../../src/app.js')
const { createMemoryClient } = await import('../memory-client.js')
const puppeteer = (await import('puppeteer-core')).default

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.json': 'application/json',
}

const web = http.createServer((req, res) => {
  const urlPath = decodeURIComponent(new URL(req.url, 'http://x').pathname)
  let file = path.join(DIST, urlPath)
  if (!file.startsWith(DIST) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    file = path.join(DIST, 'index.html')
  }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] ?? 'application/octet-stream' })
  fs.createReadStream(file).pipe(res)
})

const api = createApp(createMemoryClient())
const apiServer = api.listen(API_PORT)
await new Promise((r) => web.listen(WEB_PORT, r))

const logs = []
const results = []
function check(name, ok, detail = '') {
  results.push({ name, ok, detail })
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`)
}

const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH || execSync('which chromium-headless-shell || which chromium || which google-chrome').toString().trim(),
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu'],
})

try {
  const page = await browser.newPage()
  await page.setViewport({ width: 1280, height: 900 })
  page.on('pageerror', (e) => logs.push(`pageerror: ${e.message}`))
  page.on('console', (m) => { if (m.type() === 'error') logs.push(`console: ${m.text()}`) })

  // ---------- Landing ----------
  await page.goto(`http://localhost:${WEB_PORT}/`, { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('h1')
  const h1 = await page.$eval('h1', (el) => el.textContent.trim())
  check('Landing hero headline', h1 === 'Shorten. Share. Track.', h1)

  // ---------- Register ----------
  await page.goto(`http://localhost:${WEB_PORT}/register`, { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('#name')
  await page.type('#name', 'E2E Tester')
  await page.type('#email', 'e2e@linksnip.test')
  await page.type('#password', 'Str0ngPass!')
  await page.type('#confirm', 'Str0ngPass!')
  await page.click('form button[type=submit]')
  await page.waitForFunction(() => location.pathname === '/dashboard', { timeout: 15000 })
  check('Register → auto-login → /dashboard', true)
  check('JWT persisted to localStorage', Boolean(await page.evaluate(() => localStorage.getItem('linksnip_token'))))

  // ---------- Create link ----------
  await page.waitForSelector('text/Create Link', { timeout: 5000 }).catch(() => {})
  await page.evaluate(() => {
    const btn = [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Create Link')
    btn?.click()
  })
  await page.waitForSelector('#original_url')
  await page.type('#original_url', `http://127.0.0.1:${WEB_PORT}/?e2e=1`)
  await page.type('#title', 'E2E link')
  await page.type('#short_code', 'e2e-test')
  await page.evaluate(() => {
    const form = document.querySelector('#original_url').closest('form')
    form.querySelector('button[type=submit]').click()
  })
  await page.waitForFunction(() => document.body.innerText.includes('E2E link'), { timeout: 15000 })
  check('Create link appears in dashboard list', true)

  const shortUrl = await page.evaluate(() => {
    const anchor = [...document.querySelectorAll('a')].find((a) => a.href.includes(':5055/'))
    return anchor?.href ?? null
  })
  check('Short URL rendered with custom code', shortUrl === `http://localhost:${API_PORT}/e2e-test`, String(shortUrl))

  // ---------- Redirect ----------
  const clickPage = await browser.newPage()
  await clickPage.goto(shortUrl, { waitUntil: 'domcontentloaded' })
  check('GET /e2e-test redirects to the original URL', clickPage.url().endsWith('/?e2e=1'), clickPage.url())
  await clickPage.close()

  // ---------- Stats ----------
  await page.goto(`http://localhost:${WEB_PORT}/dashboard`, { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => document.body.innerText.includes('E2E link'), { timeout: 15000 })
    await page.evaluate(() => {
    const btn = [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Stats')
    btn?.click()
  })
    await page.waitForFunction(() => document.body.innerText.toLowerCase().includes('total clicks'), { timeout: 15000 })
    const total = await page.evaluate(() => {
    const label = [...document.querySelectorAll('p')].find((p) => p.textContent.trim() === 'Total clicks')
    return label?.nextElementSibling?.textContent.trim()
  })
  check('Stats panel shows total clicks = 1', total === '1', String(total))
  const bars = await page.$$eval('svg .recharts-bar-rectangle', (els) => els.length).catch(() => 0)
  check('7-day bar chart rendered', bars === 7, `${bars} bars`)
  await page.keyboard.press('Escape')

  // ---------- Dark mode ----------
  const themeBefore = await page.evaluate(() => document.documentElement.getAttribute('data-theme'))
  await page.click('[aria-label="Switch to dark mode"], [aria-label="Switch to light mode"]')
  const themeAfter = await page.evaluate(() => document.documentElement.getAttribute('data-theme'))
  const stored = await page.evaluate(() => localStorage.getItem('linksnip_theme'))
  check('Dark mode toggle flips data-theme + persists', themeBefore !== themeAfter && stored === themeAfter, `${themeBefore} → ${themeAfter}`)

  // ---------- Toggle inactive ----------
  await page.evaluate(() => document.querySelector('[role=switch]')?.click())
  await page.waitForFunction(() => document.body.innerText.includes('Inactive'), { timeout: 10000 })
  const inactiveResp = await fetch(`http://localhost:${API_PORT}/e2e-test`, { redirect: 'manual' })
  check('Inactive link stops redirecting (410)', inactiveResp.status === 410, String(inactiveResp.status))
  await page.evaluate(() => document.querySelector('[role=switch]')?.click())
  await page.waitForFunction(() => !document.body.innerText.includes('Inactive'), { timeout: 10000 })

  // ---------- Delete ----------
  await page.evaluate(() => {
    const btn = [...document.querySelectorAll('button')].find((b) => b.getAttribute('aria-label')?.startsWith('Delete'))
    btn?.click()
  })
  await page.waitForFunction(() => document.body.innerText.includes('Delete this link?'), { timeout: 10000 })
  await page.evaluate(() => {
    const btn = [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Delete')
    btn?.click()
  })
  await page.waitForFunction(() => document.body.innerText.includes('No links yet'), { timeout: 15000 })
  check('Delete removes the link and shows the empty state', true)

  // ---------- Mobile layout ----------
  await page.setViewport({ width: 390, height: 844 })
  await page.goto(`http://localhost:${WEB_PORT}/dashboard`, { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('h1')
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  check('No horizontal overflow at 390px wide', overflow <= 1, `${overflow}px`)
} catch (error) {
  check('E2E run completed without throwing', false, error.stack?.split('\n').slice(0,4).join(' | ') ?? error.message)
  try {
    const p = (await browser.pages()).at(-1)
    console.log('\nPAGE URL:', p.url())
    console.log('PAGE TEXT:\n' + (await p.evaluate(() => document.body.innerText)).slice(0, 1200))
  } catch {}
} finally {
  await browser.close()
  apiServer.close()
  web.close()
}

const failed = results.filter((r) => !r.ok)
if (logs.length) console.log('\nbrowser errors:\n' + logs.join('\n'))
console.log(`\n${results.length - failed.length}/${results.length} checks passed`)
process.exit(failed.length ? 1 : 0)