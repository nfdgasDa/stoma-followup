// 苹果设备兼容性验收：模拟 iPhone Safari（UA / 视口 / 触屏），并禁用 localStorage，
// 以 file:// 直接打开单文件离线包，确认在 iOS 隔离 WebView 里也能正常打开、登录与切换两端
import puppeteer from 'puppeteer-core'
import { pathToFileURL } from 'url'

const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const FILE = process.env.OFFLINE_STAFF_FILE || 'C:/Users/q1525/WorkBuddy/spaces/2026_12_21_08-38-18/stoma-followup/frontend/dist-offline-staff/offline-staff.html'
const SHOTS = 'C:/Users/q1525/WorkBuddy/spaces/2026_12_21_08-38-18/stoma-followup/e2e/shots'
const IPHONE_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1'

const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new', args: ['--no-sandbox'] })
const page = await browser.newPage()
await page.setUserAgent(IPHONE_UA)
await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 3, isMobile: true, hasTouch: true })
// 模拟 iOS 文件预览 / 隔离 WebView：localStorage 一访问就抛 SecurityError
await page.evaluateOnNewDocument(() => {
  try {
    Object.defineProperty(window, 'localStorage', {
      configurable: true,
      get() { throw new DOMException('The operation is insecure.', 'SecurityError') }
    })
  } catch (e) {}
})
// 只允许 file:// 与 data:，拦截一切网络请求，确认真正离线
await page.setRequestInterception(true)
const netReqs = []
page.on('request', r => {
  const u = r.url()
  if (u.startsWith('file://') || u.startsWith('data:') || u.startsWith('blob:')) r.continue()
  else { netReqs.push(u); r.abort() }
})
const errors = []
page.on('pageerror', e => errors.push('PAGEERROR: ' + e.message))
page.on('console', m => { if (m.type() === 'error') errors.push('CONSOLE: ' + m.text().slice(0, 300)) })

const sleep = ms => new Promise(r => setTimeout(r, ms))
let pass = 0, fail = 0
const check = (name, ok, extra = '') => { ok ? pass++ : fail++; console.log(`${ok ? 'PASS' : 'FAIL'} ${name} ${extra}`) }
const text = () => page.evaluate(() => document.body.innerText)
const shot = n => page.screenshot({ path: `${SHOTS}/apple-${n}.png` })
const base = pathToFileURL(FILE).href
const clickText = async (sel, kw) => {
  const list = await page.$$(sel)
  for (const el of list) { const t = await page.evaluate(e => e.textContent.trim(), el); if (t.includes(kw)) { await el.click(); return true } }
  return false
}
const readCaptcha = async () => {
  for (let i = 0; i < 20; i++) {
    const q = await page.evaluate(() => document.querySelector('img[data-question]')?.getAttribute('data-question') || '')
    const m = q.match(/(\d+)\s*\+\s*(\d+)/)
    if (m) return { q, ans: String(Number(m[1]) + Number(m[2])) }
    await sleep(150)
  }
  return { q: '', ans: '' }
}

// ===== 1. iPhone 打开管理端离线页（localStorage 被禁用） =====
await page.goto(base, { waitUntil: 'load' })
await sleep(1000)
let t = await text()
check('iPhone 打开管理端离线页', t.includes('造口术后随访管理系统') && page.url().includes('#/staff/login'), page.url().split('#')[1])
check('apple-mobile-web-app 与 viewport 元信息', await page.evaluate(() =>
  !!document.querySelector('meta[name="apple-mobile-web-app-capable"]') &&
  !!document.querySelector('meta[name="viewport"]')?.content.includes('viewport-fit=cover')), '')
const storage = await page.evaluate(() => {
  try { localStorage.setItem('t', '1'); return { ok: localStorage.getItem('t') === '1', isNative: localStorage instanceof Storage } } catch (e) { return { ok: false, msg: e.message } }
})
check('localStorage 不可用时降级为内存存储', storage.ok && storage.isNative === false, JSON.stringify(storage))
const cap = await readCaptcha()
await page.evaluate(({ ans }) => {
  const inputs = document.querySelectorAll('input')
  const set = (el, v) => { el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })) }
  set(inputs[0], 'admin'); set(inputs[1], '123456'); set(inputs[2], ans)
}, { ans: cap.ans })
await clickText('button', '登录')
await sleep(1600)
t = await text()
check('iPhone 登录管理端成功', t.includes('统计概览') && page.url().includes('#/staff'), page.url().split('#')[1])
await shot('01-staff-dashboard')

// ===== 2. 移动端抽屉菜单 =====
const burger = await page.$('.hamburger')
if (burger) { await burger.click(); await sleep(700) }
t = await text()
check('抽屉菜单含业务管理与系统管理', ['业务管理', '患者管理', '随访管理', '系统管理', '满意度问卷'].every(k => t.includes(k)), '')
await shot('02-staff-drawer')
await page.evaluate(() => { const d = document.querySelector('.el-overlay'); if (d) d.click() })
await sleep(500)

// ===== 3. 管理端进入患者管理列表 =====
await page.goto(base + '#/staff/patients', { waitUntil: 'load' })
await sleep(1000)
t = await text()
check('iPhone 患者管理页正常渲染', t.includes('患者档案') && t.includes('张三') && t.includes('李四'), '')
await shot('03-staff-patients')
const overflow1 = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
check('管理端窄屏无横向溢出', overflow1 <= 1, `overflow=${overflow1}`)

// ===== 4. 切换到患者端并登录 =====
await page.evaluate(() => { location.hash = '#/patient/login' })
await sleep(1000)
t = await text()
check('同一离线包可切换患者端登录', t.includes('患者登录') || t.includes('手机号'), page.url().split('#')[1])
await page.evaluate(() => {
  const inputs = document.querySelectorAll('input')
  const set = (el, v) => { el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })) }
  set(inputs[0], '13800001111'); set(inputs[1], '123456')
})
await clickText('button', '登录')
await sleep(1500)
t = await text()
check('iPhone 登录患者端成功', t.includes('您好，张三') && page.url().endsWith('#/patient'), page.url().split('#')[1])
await shot('04-patient-home')
const overflow2 = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
check('患者端宽带安全区与底部导航', overflow2 <= 1 && !!(await page.$('.van-tabbar')), `overflow=${overflow2}`)

// ===== 5. 全程零外网、零报错 =====
check('全程无外部网络请求', netReqs.length === 0, netReqs.join(','))
check('全程无页面脚本报错', errors.length === 0, errors.slice(0, 3).join(' | '))

console.log(`合计 ${pass} passed, ${fail} failed`)
await browser.close()
process.exit(fail ? 1 : 0)
