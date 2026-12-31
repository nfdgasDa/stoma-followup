// 模块十二 staff-mobile 验收脚本：医护端移动端适配与扫码入口
// 依赖 puppeteer-core 与本机 Chrome；需要服务运行在 BASE（默认 http://localhost:8080）
import puppeteer from 'puppeteer-core'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { mkdirSync } from 'node:fs'

const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const BASE = process.env.BASE || 'http://localhost:8080'
const outDir = process.env.SHOT_DIR || join(dirname(fileURLToPath(import.meta.url)), 'shots')
if (!process.env.SHOT_DIR) mkdirSync(outDir, { recursive: true })

let pass = 0
let fail = 0
function check(name, ok, detail = '') {
  if (ok) { pass++; console.log(`PASS ${name}`) } else { fail++; console.log(`FAIL ${name}${detail ? ' :: ' + detail : ''}`) }
}
const sleep = ms => new Promise(r => setTimeout(r, ms))

const STAFF_PAGES = ['staff', 'staff/patients', 'staff/followups', 'staff/warnings', 'staff/scales', 'staff/edu', 'staff/tickets', 'staff/ai', 'staff/activities', 'staff/survey', 'staff/system']

async function clickByText(page, selector, text) {
  const handles = await page.$$(selector)
  for (const h of handles) {
    const t = await page.evaluate(el => (el.innerText || el.textContent || '').trim(), h)
    if (t.includes(text)) { await h.click(); return true }
  }
  return false
}

async function loginStaff(page) {
  await page.goto(BASE + '/staff/login', { waitUntil: 'networkidle2' })
  if (!page.url().includes('/staff/login')) {
    // 同一浏览器上下文共享 localStorage，已登录时先退出再进入登录页
    await page.evaluate(() => { localStorage.removeItem('token_staff'); localStorage.removeItem('user_staff') })
    await page.goto(BASE + '/staff/login', { waitUntil: 'networkidle2' })
  }
  await sleep(600)
  await page.evaluate(() => {
    const inputs = document.querySelectorAll('input')
    inputs[0].value = 'admin'; inputs[0].dispatchEvent(new Event('input', { bubbles: true }))
    inputs[1].value = '123456'; inputs[1].dispatchEvent(new Event('input', { bubbles: true }))
    const q = document.querySelector('[data-question]')?.getAttribute('data-question') || ''
    const m = q.match(/(\d+)\s*([+-])\s*(\d+)/)
    const ans = m ? (m[2] === '+' ? Number(m[1]) + Number(m[3]) : Number(m[1]) - Number(m[3])) : ''
    inputs[2].value = String(ans); inputs[2].dispatchEvent(new Event('input', { bubbles: true }))
  })
  await clickByText(page, 'button', '登录')
  await sleep(2000)
}

async function overflowInfo(page) {
  return page.evaluate(() => ({
    sw: document.documentElement.scrollWidth,
    iw: window.innerWidth,
    // 找出最宽的可见元素，便于定位溢出源
    worst: (() => {
      let max = 0, tag = ''
      document.querySelectorAll('body *').forEach(el => {
        const cs = getComputedStyle(el)
        if (cs.position === 'fixed' || cs.display === 'none' || cs.visibility === 'hidden') return
        const r = el.getBoundingClientRect()
        if (r.width > 0 && r.right > max) { max = r.right; tag = el.className?.toString().slice(0, 60) + '|' + el.tagName }
      })
      return { right: Math.round(max), tag }
    })()
  }))
}

const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new', args: ['--no-sandbox', '--window-size=390,844'] })
const errors = []

// ===== 移动端主流程 =====
const page = await browser.newPage()
await page.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 })
page.on('pageerror', e => errors.push('M-PAGEERROR: ' + e.message))
page.on('console', m => {
  if (m.type() !== 'error') return
  const t = m.text()
  // 手动输入无效绑定码时接口按业务子码返回 400，浏览器会记录资源 400，属预期
  if (t.includes('Failed to load resource') && t.includes('status of 400')) return
  errors.push('M-CONSOLE: ' + t.slice(0, 200))
})

await loginStaff(page)
check('移动端登录成功进入工作台', page.url().replace(BASE, '') === '/staff', page.url())

const hasAside = await page.$('.aside')
const hasBurger = await page.$('.hamburger')
check('窄屏不渲染固定侧边栏', !hasAside)
check('窄屏顶部显示汉堡菜单按钮', !!hasBurger)

// 抽屉菜单开合与跳转
await page.click('.hamburger')
await sleep(600)
const drawerOpen = await page.evaluate(() => {
  const d = document.querySelector('.el-drawer')
  if (!d) return null
  const r = d.getBoundingClientRect()
  return { visible: r.width > 0 && getComputedStyle(d).display !== 'none', width: Math.round(r.width) }
})
check('点击汉堡按钮弹出抽屉菜单', !!drawerOpen && drawerOpen.visible && drawerOpen.width > 100 && drawerOpen.width <= 260, JSON.stringify(drawerOpen))
await page.screenshot({ path: `${outDir}/m01-drawer.png` })
const clicked = await clickByText(page, '.el-drawer .el-menu-item', '医院管理')
await sleep(900)
check('抽屉菜单可跳转到医院管理', clicked && page.url().includes('/staff/system?tab=hospitals'), page.url())
await sleep(400)
const drawerClosed = await page.evaluate(() => {
  const d = document.querySelector('.el-drawer')
  if (!d) return true
  const r = d.getBoundingClientRect()
  return !(r.width > 0 && getComputedStyle(d).display !== 'none')
})
check('跳转后抽屉菜单自动关闭', drawerClosed)

// 逐页检查横向溢出
const overflows = []
for (const p of STAFF_PAGES) {
  await page.goto(`${BASE}/${p}`, { waitUntil: 'networkidle2' })
  await sleep(800)
  const info = await overflowInfo(page)
  const ok = info.sw <= info.iw + 1
  if (!ok) overflows.push({ page: p, sw: info.sw, iw: info.iw, worst: info.worst })
  await page.screenshot({ path: `${outDir}/m-${p.replace(/\//g, '-')}.png` })
  check(`移动端 ${p} 无整页横向溢出`, ok, JSON.stringify(info))
}

// 管理端角色与权限页在窄屏下无横向溢出
await page.goto(`${BASE}/staff/system?tab=roles`, { waitUntil: 'networkidle2' })
await sleep(1000)
const rolesOv = await overflowInfo(page)
check('移动端角色与权限页无整页横向溢出', rolesOv.sw <= rolesOv.iw + 1, JSON.stringify(rolesOv))
await page.screenshot({ path: `${outDir}/m-role-matrix.png` })

// 管理端统计概览：点击指标卡下钻弹窗不超出视口
await page.goto(`${BASE}/staff`, { waitUntil: 'networkidle2' })
await sleep(1400)
const kpiCard = await page.$('.admin-kpi .stat.card')
if (kpiCard) {
  await kpiCard.click()
  await sleep(1000)
  const dd = await page.evaluate(() => {
    const d = document.querySelector('.el-dialog')
    if (!d) return null
    const r = d.getBoundingClientRect()
    return { width: Math.round(r.width), iw: window.innerWidth, sw: document.documentElement.scrollWidth }
  })
  check('移动端指标下钻弹窗宽度不超过视口', !!dd && dd.width <= dd.iw && dd.sw <= dd.iw + 1, JSON.stringify(dd))
  await page.keyboard.press('Escape')
  await sleep(400)
} else {
  check('移动端统计概览显示可点击的指标卡', false, '未找到指标卡')
}

// 患者管理：新建弹窗与详情抽屉宽度、表单项纵向排列
await page.goto(`${BASE}/staff/patients`, { waitUntil: 'networkidle2' })
await sleep(900)
await clickByText(page, 'button', '新建患者档案')
await sleep(600)
const dlg = await page.evaluate(() => {
  const d = document.querySelector('.el-dialog')
  if (!d) return null
  const r = d.getBoundingClientRect()
  return { width: Math.round(r.width), iw: window.innerWidth, sw: document.documentElement.scrollWidth }
})
check('新建患者弹窗宽度不超过视口且页面不溢出', !!dlg && dlg.width <= dlg.iw && dlg.sw <= dlg.iw + 1, JSON.stringify(dlg))
await page.screenshot({ path: `${outDir}/m02-create-dialog.png` })
await clickByText(page, '.el-dialog button', '取消')
await sleep(400)

const hasRow = await page.evaluate(() => !!document.querySelector('.el-table__body .el-table__row'))
if (hasRow) {
  const opened = await clickByText(page, '.el-table__body button', '详情')
  await sleep(1200)
  const dr = await page.evaluate(() => {
    const d = document.querySelector('.el-drawer.rtl') || document.querySelector('.el-drawer')
    if (!d) return null
    const r = d.getBoundingClientRect()
    const item = d.querySelector('.el-form-item')
    const label = d.querySelector('.el-form-item__label')
    const stacked = item && label ? item.getBoundingClientRect().top - label.getBoundingClientRect().top >= 0 && Math.abs(item.getBoundingClientRect().left - label.getBoundingClientRect().left) < 6 : null
    return { width: Math.round(r.width), iw: window.innerWidth, stacked, sw: document.documentElement.scrollWidth }
  })
  check('患者详情抽屉占满窄屏（≤视口宽度）', opened && !!dr && dr.width <= dr.iw && dr.width >= 300, JSON.stringify(dr))
  check('抽屉内表单标签纵向排列（标签置顶）', !!dr && dr.stacked === true, JSON.stringify(dr))
  await page.screenshot({ path: `${outDir}/m03-patient-drawer.png` })
  await page.keyboard.press('Escape')
  await sleep(400)
} else {
  check('患者列表存在可打开详情的行', false, '无患者数据，无法验证详情抽屉')
}

// 扫码页：入口元素、手动输码、无摄像头降级
await page.goto(`${BASE}/staff/bind`, { waitUntil: 'networkidle2' })
await sleep(900)
const scanBtnExists = await page.evaluate(() => {
  const b = document.querySelector('.scan-btn')
  const input = document.querySelector('.code-input input')
  const r = b?.getBoundingClientRect()
  return { btn: !!b, input: !!input, btnWidth: r ? Math.round(r.width) : 0, bodyLen: document.body.innerText.length }
})
check('扫码页有“扫一扫”主按钮与 6 位码输入框', scanBtnExists.btn && scanBtnExists.input && scanBtnExists.btnWidth >= 320, JSON.stringify(scanBtnExists))
await page.screenshot({ path: `${outDir}/m04-bind-entry.png` })

// 手动输码：不存在的 6 位码应给出失效提示，不白屏
await page.type('.code-input input', '000000')
await clickByText(page, 'button', '查询')
await sleep(1200)
const manualErr = await page.evaluate(() => {
  const e = document.querySelector('.err')
  return { text: e ? e.innerText : '', bodyLen: document.body.innerText.length }
})
check('手动输入无效码给出失效提示且页面正常', /失效|不存在|已过期/.test(manualErr.text), JSON.stringify(manualErr))

// 点击扫一扫（headless 无摄像头）：要么出现降级提示，要么打开扫码层后报错降级
await page.goto(`${BASE}/staff/bind`, { waitUntil: 'networkidle2' })
await sleep(600)
await page.click('.scan-btn')
await sleep(2500)
const scanAttempt = await page.evaluate(() => {
  const e = document.querySelector('.err')
  const layer = document.querySelector('.scan-layer')
  return { err: e ? e.innerText : '', layerVisible: !!layer, hasVideo: !!document.querySelector('#scan-reader video') }
})
check('无摄像头时给出可操作提示且手动输码仍可用', (/摄像头/.test(scanAttempt.err)) && !!(await page.$('.code-input input')), JSON.stringify(scanAttempt))
if (scanAttempt.layerVisible) {
  const closeOk = await clickByText(page, '.scan-close', '关闭')
  await sleep(500)
  const stillLayer = await page.$('.scan-layer')
  check('扫码层可关闭', closeOk && !stillLayer)
}

// 非安全上下文降级
const page2 = await browser.newPage()
await page2.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true })
await page2.evaluateOnNewDocument(() => {
  Object.defineProperty(window, 'isSecureContext', { get: () => false, configurable: true })
  if (navigator.mediaDevices) { try { Object.defineProperty(navigator, 'mediaDevices', { get: () => undefined, configurable: true }) } catch (e) {} }
})
await loginStaff(page2)
await page2.goto(`${BASE}/staff/bind`, { waitUntil: 'networkidle2' })
await sleep(700)
await page2.click('.scan-btn')
await sleep(600)
const insecure = await page2.evaluate(() => {
  const e = document.querySelector('.err')
  return { err: e ? e.innerText : '', layer: !!document.querySelector('.scan-layer'), input: !!document.querySelector('.code-input input') }
})
check('非 HTTPS 环境点击扫一扫提示降级且不打开摄像头', /HTTPS/.test(insecure.err) && !insecure.layer && insecure.input, JSON.stringify(insecure))
await page2.screenshot({ path: `${outDir}/m05-bind-insecure.png` })
await page2.close()

// ===== 桌面端回归 =====
const desk = await browser.newPage()
await desk.setViewport({ width: 1440, height: 900 })
await loginStaff(desk)
await sleep(500)
const desktopState = await desk.evaluate(() => ({
  aside: !!document.querySelector('.aside'),
  burger: !!document.querySelector('.hamburger'),
  menuItems: document.querySelectorAll('.aside .el-menu-item').length,
  sw: document.documentElement.scrollWidth, iw: window.innerWidth
}))
check('桌面端保留固定侧边栏与全部菜单项', desktopState.aside && !desktopState.burger && desktopState.menuItems === 13, JSON.stringify(desktopState))
check('桌面端工作台无横向溢出', desktopState.sw <= desktopState.iw + 1, JSON.stringify(desktopState))
await desk.close()

await browser.close()

// ===== 模拟摄像头：扫码层打开与关闭 =====
const browser2 = await puppeteer.launch({ executablePath: CHROME, headless: 'new', args: ['--no-sandbox', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] })
const p3 = await browser2.newPage()
await p3.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 })
const errs3 = []
p3.on('pageerror', e => errs3.push('P3-PAGEERROR: ' + e.message))
p3.on('console', m => { if (m.type() === 'error') errs3.push('P3-CONSOLE: ' + m.text().slice(0, 150)) })
await loginStaff(p3)
await p3.goto(`${BASE}/staff/bind`, { waitUntil: 'networkidle2' })
await sleep(600)
await p3.click('.scan-btn')
await sleep(3200)
const scanState = await p3.evaluate(() => {
  const l = document.querySelector('.scan-layer')
  const v = document.querySelector('#scan-reader video')
  return { layer: !!l, video: !!v, videoW: v ? Math.round(v.getBoundingClientRect().width) : 0 }
})
check('摄像头可用时打开全屏扫码层并出视频画面', scanState.layer && scanState.video && scanState.videoW > 0, JSON.stringify(scanState))
await p3.screenshot({ path: `${outDir}/m06-scan-layer.png` })
await clickByText(p3, '.scan-close', '关闭')
await sleep(700)
const layerGone = await p3.evaluate(() => !document.querySelector('.scan-layer'))
check('扫码层可关闭', layerGone)
check('打开与关闭扫码层无页面/控制台错误', errs3.length === 0, errs3.slice(0, 3).join(' | '))
await browser2.close()

if (errors.length) { console.log('页面错误:'); errors.slice(0, 10).forEach(e => console.log('  ' + e)) }
if (errors.length === 0) { pass++ } else { fail++; console.log('FAIL 全程无页面/控制台错误 :: ' + errors.slice(0, 5).join(' | ')) }
console.log(`\n结果: ${pass} passed, ${fail} failed`)
process.exit(fail > 0 ? 1 : 0)
