import puppeteer from 'puppeteer-core'
import fs from 'fs'
import { dirname, join } from 'path'
import { fileURLToPath } from 'url'

const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const BASE = process.env.BASE || 'http://localhost:8080'
const outDir = process.env.SHOT_DIR || join(dirname(fileURLToPath(import.meta.url)), 'shots')
if (!fs.existsSync(outDir)) fs.mkdirSync(outDir, { recursive: true })

const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new', args: ['--no-sandbox', '--window-size=1440,900'] })
const page = await browser.newPage()
await page.setViewport({ width: 1440, height: 900 })
const errors = []
page.on('pageerror', e => errors.push('PAGEERROR: ' + e.message))
page.on('console', m => { if (m.type() === 'error') errors.push('CONSOLE: ' + m.text().slice(0, 200)) })

async function shot(name) { await page.screenshot({ path: `${outDir}/${name}.png`, fullPage: false }) }

// ---- 医护端 ----
await page.goto(BASE + '/staff/login', { waitUntil: 'networkidle2' })
await new Promise(r => setTimeout(r, 800))
await shot('01-staff-login')
// 登录
await page.evaluate(() => {
  const inputs = document.querySelectorAll('input')
  inputs[0].value = 'admin'; inputs[0].dispatchEvent(new Event('input', { bubbles: true }))
  inputs[1].value = '123456'; inputs[1].dispatchEvent(new Event('input', { bubbles: true }))
  const q = document.querySelector('[data-question]')?.getAttribute('data-question') || ''
  const m = q.match(/(\d+)\s*([+-])\s*(\d+)/)
  const ans = m ? (m[2] === '+' ? Number(m[1]) + Number(m[3]) : Number(m[1]) - Number(m[3])) : ''
  inputs[2].value = String(ans); inputs[2].dispatchEvent(new Event('input', { bubbles: true }))
})
const btns = await page.$$('button')
for (const b of btns) { const t = await page.evaluate(el => el.textContent.trim(), b); if (t.includes('登录')) { await b.click(); break } }
await new Promise(r => setTimeout(r, 2500))
console.log('after login url:', page.url())
await shot('02-staff-dashboard')

const staffRoutes = [
  ['staff/patients', '03-patients'], ['staff/bind', '03b-bind'], ['staff/followups', '04-followups'], ['staff/warnings', '05-warnings'],
  ['staff/scales', '06-scales'], ['staff/edu', '07-edu'], ['staff/tickets', '08-tickets'],
  ['staff/ai', '09-ai'], ['staff/activities', '10-activities'], ['staff/survey', '11-survey'], ['staff/system', '12-system']
]
for (const [r, name] of staffRoutes) {
  await page.goto(`${BASE}/${r}`, { waitUntil: 'networkidle2' })
  await new Promise(r2 => setTimeout(r2, 900))
  console.log(r, '->', await page.title(), '| body len', (await page.evaluate(() => document.body.innerText.length)))
  await shot(name)
}

// ---- 患者端 ----
const p2 = await browser.newPage()
await p2.setViewport({ width: 414, height: 896, isMobile: true, hasTouch: true })
p2.on('pageerror', e => errors.push('P-PAGEERROR: ' + e.message))
p2.on('console', m => { if (m.type() === 'error') errors.push('P-CONSOLE: ' + m.text().slice(0, 200)) })
await p2.goto(BASE + '/patient/bind-code', { waitUntil: 'networkidle2' })
await new Promise(r => setTimeout(r, 700))
console.log('patient/bind-code -> body len', (await p2.evaluate(() => document.body.innerText.length)))
await p2.screenshot({ path: `${outDir}/19b-patient-bind-code.png` })
await p2.goto(BASE + '/patient/login', { waitUntil: 'networkidle2' })
await new Promise(r => setTimeout(r, 700))
await p2.screenshot({ path: `${outDir}/20-patient-login.png` })
await p2.evaluate(() => {
  const inputs = document.querySelectorAll('input')
  inputs[0].value = '13800001111'; inputs[0].dispatchEvent(new Event('input', { bubbles: true }))
  inputs[1].value = '123456'; inputs[1].dispatchEvent(new Event('input', { bubbles: true }))
})
const pbtn = await p2.$$('button')
for (const b of pbtn) { const t = await p2.evaluate(el => el.textContent.trim(), b); if (t.includes('登录')) { await b.click(); break } }
await new Promise(r => setTimeout(r, 2200))
console.log('patient url:', p2.url())
await p2.screenshot({ path: `${outDir}/21-patient-home.png` })
for (const [r, name] of [['patient/plans', '22-patient-plans'], ['patient/edu', '23-patient-edu'], ['patient/consult', '24-patient-consult'], ['patient/mine', '25-patient-mine'], ['patient/activities', '26-patient-activities'], ['patient/survey', '27-patient-survey'], ['patient/report', '28-patient-report'], ['patient/plan/2', '29-patient-plan-detail']]) {
  await p2.goto(`${BASE}/${r}`, { waitUntil: 'networkidle2' })
  await new Promise(r2 => setTimeout(r2, 800))
  console.log(r, '-> body len', (await p2.evaluate(() => document.body.innerText.length)))
  await p2.screenshot({ path: `${outDir}/${name}.png` })
}
console.log('ERRORS:', errors.length)
errors.slice(0, 30).forEach(e => console.log(e))
await browser.close()
process.exit(errors.length > 0 ? 1 : 0)
