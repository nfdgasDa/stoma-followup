// 模块十三 patient-mobile 验收脚本：PWA 资源、元信息、Service Worker 离线壳、断网提示、安装入口、下拉刷新、安全区
import puppeteer from 'puppeteer-core'
import { BASE, check, done } from './lib.mjs'

const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const PHONE = { username: '13800001111', password: '123456' }

function pngSize(buf) {
  if (buf.length < 24 || buf.toString('ascii', 1, 4) !== 'PNG') return null
  return { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20) }
}

// ===== 1. 匿名可访问性与 manifest 内容 =====
const rManifest = await fetch(BASE + '/manifest.webmanifest')
const manifest = await rManifest.json().catch(() => null)
check('manifest 匿名可访问且为 JSON', rManifest.status === 200 && !!manifest, `status=${rManifest.status}`)
check('manifest 声明名称与 start_url/display/scope',
  manifest?.name === '造口随访' && manifest?.start_url === '/patient' && manifest?.display === 'standalone'
  && manifest?.scope === '/' && manifest?.orientation === 'portrait',
  JSON.stringify(manifest && { name: manifest.name, start_url: manifest.start_url, display: manifest.display, scope: manifest.scope, orientation: manifest.orientation }))
check('manifest 声明 theme_color/background_color', manifest?.theme_color === '#2f9e79' && manifest?.background_color === '#f5f7fa', JSON.stringify(manifest?.theme_color))
const sizes = (manifest?.icons || []).map(i => i.sizes)
check('manifest 图标含 192x192 与 512x512', sizes.includes('192x192') && sizes.includes('512x512'), JSON.stringify(sizes))
let iconsOk = true
for (const icon of manifest?.icons || []) {
  const r = await fetch(BASE + icon.src)
  const buf = Buffer.from(await r.arrayBuffer())
  const sz = pngSize(buf)
  const [w, h] = String(icon.sizes).split('x').map(Number)
  if (r.status !== 200 || !sz || sz.w !== w || sz.h !== h) { iconsOk = false; console.log('  icon bad:', icon.src, r.status, JSON.stringify(sz)) }
}
check('manifest 声明的每个图标可匿名访问且尺寸正确', iconsOk)
const rApple = await fetch(BASE + '/icons/apple-touch-icon.png')
const appleSize = pngSize(Buffer.from(await rApple.arrayBuffer()))
check('apple-touch-icon 可访问且为 180x180', rApple.status === 200 && appleSize?.w === 180 && appleSize?.h === 180, JSON.stringify(appleSize))
const rSw = await fetch(BASE + '/sw.js')
const swText = await rSw.text()
check('sw.js 可匿名访问且声明外壳缓存', rSw.status === 200 && swText.includes('stoma-shell-') && swText.includes('/index.html'), `status=${rSw.status}`)
check('sw.js 不缓存 /api/ 请求', swText.includes("startsWith('/api/')") || swText.includes('startsWith("/api/")'))

// ===== 2. 浏览器侧检查 =====
const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new', args: ['--no-sandbox'] })
const page = await browser.newPage()
await page.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 })
const errors = []
page.on('pageerror', e => errors.push('PAGEERROR: ' + e.message))
page.on('console', m => {
  if (m.type() !== 'error') return
  const t = m.text()
  // 离线用例期间接口请求失败属于预期网络错误，不计入应用错误
  if (t.includes('ERR_INTERNET_DISCONNECTED') || t.includes('ERR_FAILED')) return
  errors.push('CONSOLE: ' + t.slice(0, 200))
})

await page.goto(BASE + '/patient/login', { waitUntil: 'networkidle2' })
const head = await page.evaluate(() => ({
  manifest: document.querySelector('link[rel="manifest"]')?.getAttribute('href'),
  theme: document.querySelector('meta[name="theme-color"]')?.getAttribute('content'),
  capable: document.querySelector('meta[name="apple-mobile-web-app-capable"]')?.getAttribute('content'),
  statusBar: document.querySelector('meta[name="apple-mobile-web-app-status-bar-style"]')?.getAttribute('content'),
  title: document.querySelector('meta[name="apple-mobile-web-app-title"]')?.getAttribute('content'),
  appleIcon: document.querySelector('link[rel="apple-touch-icon"]')?.getAttribute('href'),
  viewport: document.querySelector('meta[name="viewport"]')?.getAttribute('content') || ''
}))
check('页面声明 manifest 与 theme-color', head.manifest === '/manifest.webmanifest' && head.theme === '#2f9e79', JSON.stringify(head))
check('页面声明 iOS 独立模式元信息与 apple-touch-icon',
  head.capable === 'yes' && head.statusBar === 'default' && head.title === '造口随访' && head.appleIcon === '/icons/apple-touch-icon.png', JSON.stringify(head))
check('viewport 含 viewport-fit=cover', head.viewport.includes('viewport-fit=cover'), head.viewport)

// 登录
await page.evaluate((u, p) => {
  const i = document.querySelectorAll('input')
  i[0].value = u; i[0].dispatchEvent(new Event('input', { bubbles: true }))
  i[1].value = p; i[1].dispatchEvent(new Event('input', { bubbles: true }))
}, PHONE.username, PHONE.password)
for (const b of await page.$$('button')) {
  const t = await page.evaluate(el => el.innerText.trim(), b)
  if (t === '登录') { await b.click(); break }
}
await page.waitForFunction(() => location.pathname === '/patient', { timeout: 8000 }).catch(() => {})
await new Promise(r => setTimeout(r, 1500))
check('患者登录后进入首页', new URL(page.url()).pathname === '/patient', page.url())

// 安全区样式规则
const safeAreaRules = await page.evaluate(() => {
  let found = []
  for (const sheet of Array.from(document.styleSheets)) {
    let rules = []
    try { rules = Array.from(sheet.cssRules || []) } catch (e) { continue }
    const walk = (list) => {
      for (const rule of list) {
        if (rule.cssRules) walk(Array.from(rule.cssRules))
        if (rule.cssText && rule.cssText.includes('safe-area-inset')) found.push(rule.cssText.slice(0, 120))
      }
    }
    walk(rules)
  }
  return found
})
check('样式包含安全区规则（safe-area-inset）', safeAreaRules.some(r => r.includes('safe-area-inset-bottom')) && safeAreaRules.some(r => r.includes('safe-area-inset-top')), JSON.stringify(safeAreaRules.slice(0, 3)))

// Service Worker 注册与缓存
const swState = await page.evaluate(async () => {
  if (!('serviceWorker' in navigator)) return { supported: false }
  const reg = await Promise.race([
    navigator.serviceWorker.ready,
    new Promise(r => setTimeout(() => r(null), 6000))
  ])
  let cached = []
  try {
    const names = await caches.keys()
    for (const n of names) {
      const c = await caches.open(n)
      const keys = await c.keys()
      cached = cached.concat(keys.map(k => new URL(k.url).pathname))
    }
  } catch (e) { /* ignore */ }
  return { supported: true, active: !!reg?.active, scriptURL: reg?.active?.scriptURL || '', cached }
})
check('安全上下文下 Service Worker 注册并激活', swState.supported && swState.active && String(swState.scriptURL).endsWith('/sw.js'), JSON.stringify(swState))
check('应用外壳已缓存（/index.html）', swState.cached.includes('/index.html'), JSON.stringify(swState.cached?.slice(0, 6)))
// 等待 controller 接管
await page.evaluate(() => navigator.serviceWorker.controller ? true : new Promise(r => {
  navigator.serviceWorker.addEventListener('controllerchange', () => r(true), { once: true })
  setTimeout(() => r(false), 4000)
}))
const hasController = await page.evaluate(() => !!navigator.serviceWorker.controller)
check('页面已被 Service Worker 接管', hasController)

// 断网后重载仍可打开外壳，并显示断网提示
await page.setOfflineMode(true)
await new Promise(r => setTimeout(r, 300))
let offlineOk = false, offlineBanner = false
try {
  await page.reload({ waitUntil: 'domcontentloaded', timeout: 15000 })
  await new Promise(r => setTimeout(r, 1200))
  offlineOk = await page.evaluate(() => document.body.innerText.includes('您好') || document.body.innerText.includes('首页'))
  offlineBanner = await page.evaluate(() => !!document.querySelector('.p-offline') && document.querySelector('.p-offline').innerText.includes('当前网络不可用'))
} catch (e) { console.log('  offline reload err:', e.message) }
check('断网刷新仍渲染应用外壳', offlineOk)
check('断网时显示缓存提示条', offlineBanner)
await page.setOfflineMode(false)
await new Promise(r => setTimeout(r, 800))
const offlineAfter = await page.evaluate(() => !!document.querySelector('.p-offline'))
check('恢复联网后提示条自动隐藏', !offlineAfter)
// 联网恢复后再刷新确认外壳可更新
await page.goto(BASE + '/patient', { waitUntil: 'networkidle2' })
await new Promise(r => setTimeout(r, 1200))

// 下拉刷新：四个页面存在 van-pull-refresh，首页触发下拉会重新请求
const pagesWithPull = ['/patient', '/patient/plans', '/patient/edu', '/patient/mine']
let pullAll = true
for (const p of pagesWithPull) {
  await page.goto(BASE + p, { waitUntil: 'networkidle2' })
  await new Promise(r => setTimeout(r, 600))
  const has = await page.evaluate(() => !!document.querySelector('.van-pull-refresh'))
  if (!has) { pullAll = false; console.log('  no pull-refresh:', p) }
}
check('首页/随访/宣教/我的均接入下拉刷新', pullAll)

// 用 CDP 触摸手势在首页下拉，断言重新发起 /api/patient/me 请求
await page.goto(BASE + '/patient', { waitUntil: 'networkidle2' })
await new Promise(r => setTimeout(r, 1000))
let refreshed = false
page.on('request', req => { if (req.url().includes('/api/patient/me')) refreshed = true })
const client = await page.createCDPSession()
await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 200, y: 140 }] })
for (let y = 160; y <= 360; y += 20) {
  await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 200, y }] })
  await new Promise(r => setTimeout(r, 30))
}
await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
await new Promise(r => setTimeout(r, 1800))
check('首页下拉刷新重新请求患者数据', refreshed)

// 安装入口：模拟 beforeinstallprompt
const install = await page.evaluate(async () => {
  const ev = new Event('beforeinstallprompt')
  ev.prompt = async () => { window.__prompted = true }
  ev.userChoice = Promise.resolve({ outcome: 'accepted' })
  window.dispatchEvent(ev)
  await new Promise(r => setTimeout(r, 300))
  const card = document.querySelector('.install-card')
  if (!card) return { shown: false }
  const text = card.innerText
  card.click()
  await new Promise(r => setTimeout(r, 300))
  return { shown: true, text, prompted: !!window.__prompted }
})
check('可安装时首页显示“添加到主屏幕”入口', install.shown && install.text.includes('添加到主屏幕'), JSON.stringify(install))
check('点击安装入口触发系统安装确认', install.prompted === true, JSON.stringify(install))
await page.goto(BASE + '/patient/mine', { waitUntil: 'networkidle2' })
await new Promise(r => setTimeout(r, 600))
const mineEntry = await page.evaluate(() => document.body.innerText.includes('添加到主屏幕'))
check('“我的”页同样显示安装入口', mineEntry)

// 独立窗口模式：入口隐藏
const p2 = await browser.newPage()
await p2.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 })
await p2.evaluateOnNewDocument(() => {
  const orig = window.matchMedia.bind(window)
  window.matchMedia = (q) => q.includes('display-mode: standalone')
    ? { matches: true, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }
    : orig(q)
})
await p2.goto(BASE + '/patient', { waitUntil: 'networkidle2' })
await new Promise(r => setTimeout(r, 1200))
const standaloneHome = await p2.evaluate(() => ({ url: location.pathname, hasCard: !!document.querySelector('.install-card') }))
check('独立窗口模式下首页不显示安装入口', standaloneHome.url === '/patient' && !standaloneHome.hasCard, JSON.stringify(standaloneHome))
await p2.goto(BASE + '/patient/mine', { waitUntil: 'networkidle2' })
await new Promise(r => setTimeout(r, 700))
const standaloneMine = await p2.evaluate(() => document.body.innerText.includes('添加到主屏幕'))
check('独立窗口模式下“我的”不显示安装入口', !standaloneMine)

// 移动端无横向溢出
await p2.goto(BASE + '/patient', { waitUntil: 'networkidle2' })
await new Promise(r => setTimeout(r, 800))
const overflow = []
for (const p of ['/patient', '/patient/plans', '/patient/edu', '/patient/consult', '/patient/mine', '/patient/report']) {
  await p2.goto(BASE + p, { waitUntil: 'networkidle2' })
  await new Promise(r => setTimeout(r, 600))
  const m = await p2.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }))
  if (m.sw > m.cw + 1) overflow.push(p + ':' + m.sw + '>' + m.cw)
}
check('患者端移动视口无整页横向溢出', overflow.length === 0, overflow.join(' | '))
check('全程无页面/控制台错误', errors.length === 0, errors.slice(0, 5).join(' | '))

await browser.close()
done()
