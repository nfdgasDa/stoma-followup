// 临时脚本：无网络环境下验证离线版单文件（file:// 直接打开）
import puppeteer from 'puppeteer-core'
import { pathToFileURL } from 'url'

const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const FILE = 'C:/Users/q1525/WorkBuddy/spaces/2026_12_21_08-38-18/stoma-followup/frontend/dist-offline/offline.html'
const SHOTS = 'C:/Users/q1525/WorkBuddy/spaces/2026_12_21_08-38-18/stoma-followup/e2e/shots'

const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new', args: ['--no-sandbox'] })
const page = await browser.newPage()
await page.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true })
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
const shot = (n) => page.screenshot({ path: `${SHOTS}/offline-${n}.png` })
const clickText = async (sel, kw) => {
  const list = await page.$$(sel)
  for (const el of list) { const t = await page.evaluate(e => e.textContent.trim(), el); if (t.includes(kw)) { await el.click(); return true } }
  return false
}

await page.goto(pathToFileURL(FILE).href, { waitUntil: 'load' })
await sleep(900)
check('offline page loaded', (await text()).includes('造口术后随访'), page.url())
await shot('01-login')

// 登录
await page.evaluate(() => {
  const inputs = document.querySelectorAll('input')
  inputs[0].value = '13800001111'; inputs[0].dispatchEvent(new Event('input', { bubbles: true }))
  inputs[1].value = '123456'; inputs[1].dispatchEvent(new Event('input', { bubbles: true }))
})
await clickText('button', '登录')
await sleep(1500)
let t = await text()
check('login -> home', t.includes('您好，张三') && t.includes('D90'), page.url())
await shot('02-home')

// 底部导航：从每个标签页点击“首页”都能回到首页（回归：Vant 路由模式把父路由当激活导致首页点不动）
for (const idx of [1, 2, 3, 4]) {
  const items = await page.$$('.van-tabbar-item')
  await items[idx].click(); await sleep(600)
  const items2 = await page.$$('.van-tabbar-item')
  await items2[0].click(); await sleep(600)
  check(`tabbar back home from tab ${idx}`, (await text()).includes('您好，张三') && page.url().endsWith('#/patient'), page.url().split('#')[1])
}

// 随访计划 → D90 在线量表填写
await page.goto(pathToFileURL(FILE).href + '#/patient/plans', { waitUntil: 'load' })
await sleep(900)
t = await text()
check('plans list', t.includes('D0') && t.includes('D180') && t.includes('已完成'), '')
await shot('03-plans')
await clickText('.plan-card', 'D90')
await sleep(1000)
t = await text()
check('plan detail questionnaire', t.includes('随访详情') && t.includes('更换造口袋的频率'))
await shot('04-plan-detail')
// 选择答案：第 1 题选第 1 项，第 2 题选第 2 项，第 3 题选第 1 项，第 4 题勾 2 项，第 5 题选第 2 项
const pick = async (qIdx, optIdx) => {
  await page.evaluate(({ qIdx, optIdx }) => {
    const cards = document.querySelectorAll('.q-card')
    const cells = cards[qIdx].querySelectorAll('.van-cell')
    cells[optIdx].click()
  }, { qIdx, optIdx })
}
await pick(0, 0); await pick(1, 1); await pick(2, 0); await pick(3, 0); await pick(3, 1); await pick(4, 1)
await sleep(300)
// 填写未按时原因
await page.evaluate(() => {
  const tas = document.querySelectorAll('textarea')
  const el = tas[tas.length - 1]
  el.value = '外出探亲，未能按时提交'; el.dispatchEvent(new Event('input', { bubbles: true }))
})
await sleep(200)
await clickText('button', '提交随访')
await sleep(1500)
t = await text()
check('submit assessment -> result', t.includes('掌握率') && t.includes('补录原因'), '')
await shot('05-plan-result')

// 宣教
await page.goto(pathToFileURL(FILE).href + '#/patient/edu', { waitUntil: 'load' })
await sleep(900)
t = await text()
check('edu list', t.includes('造口袋更换流程') && t.includes('置顶'))
await shot('06-edu')
await clickText('.edu-card', '造口袋更换流程')
await sleep(900)
t = await text()
check('edu detail + read', t.includes('已读') && t.includes('一、准备工作'))
await shot('07-edu-detail')

// 咨询：智能问答 + 人工工单
await page.goto(pathToFileURL(FILE).href + '#/patient/consult', { waitUntil: 'load' })
await sleep(900)
const askQ = async (q) => {
  await page.evaluate((q) => { const i = document.querySelector('.input-bar input'); i.value = q; i.dispatchEvent(new Event('input', { bubbles: true })) }, q)
  await sleep(150)
  await clickText('.input-bar button', '发送')
  await sleep(700)
}
await askQ('造口袋多久换一次')
t = await text()
check('ai answer with source', t.includes('2-3 天更换') && t.includes('参考依据'))
await askQ('造口大出血怎么办')
t = await text()
check('ai emergency interception', t.includes('立即前往医院急诊') && t.includes('申请人工服务'))
await shot('08-consult-ai')
await clickText('button', '申请人工服务')
await sleep(700)
await page.evaluate(() => { const tas = document.querySelectorAll('.van-popup textarea'); const el = tas[tas.length - 1]; if (el) { el.value = '造口大量出血，已联系急诊'; el.dispatchEvent(new Event('input', { bubbles: true })) } })
await sleep(200)
await clickText('.van-popup button', '提交')
await sleep(1200)
t = await text()
check('ticket created', t.includes('造口大量出血') && t.includes('待处理'))
await shot('09-consult-tickets')

// 公益活动报名
await page.goto(pathToFileURL(FILE).href + '#/patient/activities', { waitUntil: 'load' })
await sleep(900)
t = await text()
check('activities list', t.includes('造口病友互助交流会') && t.includes('立即报名'))
await clickText('button', '立即报名')
await sleep(700)
await page.evaluate(() => {
  const inputs = document.querySelectorAll('.van-popup input')
  if (inputs[0]) { inputs[0].value = '张三'; inputs[0].dispatchEvent(new Event('input', { bubbles: true })) }
  if (inputs[1]) { inputs[1].value = '13800001111'; inputs[1].dispatchEvent(new Event('input', { bubbles: true })) }
})
await sleep(200)
await clickText('.van-popup button', '确认报名')
await sleep(1200)
t = await text()
check('activity signed', t.includes('已报名') && t.includes('138****1111'))
await shot('10-activities')

// 满意度问卷
await page.goto(pathToFileURL(FILE).href + '#/patient/survey', { waitUntil: 'load' })
await sleep(900)
check('survey form', (await text()).includes('满意度问卷') && (await text()).includes('非常满意'))
await page.evaluate(() => {
  const cards = document.querySelectorAll('.q-card')
  cards.forEach((c, i) => { const cells = c.querySelectorAll('.van-cell'); if (cells.length) cells[0].click() })
})
await sleep(200)
await clickText('button', '提交问卷')
await sleep(1300)
t = await text()
check('survey submitted', t.includes('问卷已提交') && t.includes('非常满意'))
await shot('11-survey-done')

// 康复报告
await page.goto(pathToFileURL(FILE).href + '#/patient/report', { waitUntil: 'load' })
await sleep(1000)
t = await text()
check('report rendered', t.includes('随访按时完成率') && t.includes('量表掌握度趋势') && t.includes('满意度均分'))
await shot('12-report')

// 绑定码
await page.goto(pathToFileURL(FILE).href + '#/patient/bind-code', { waitUntil: 'load' })
await sleep(800)
await page.evaluate(() => {
  const inputs = document.querySelectorAll('input')
  inputs[0].value = '13800002222'; inputs[0].dispatchEvent(new Event('input', { bubbles: true }))
  inputs[1].value = 'ZY2026002'; inputs[1].dispatchEvent(new Event('input', { bubbles: true }))
})
await sleep(150)
await clickText('button', '生成绑定码')
await sleep(1200)
t = await text()
check('bind code + qr', t.includes('请出示给医生/护士扫码') && (await page.evaluate(() => !!document.querySelector('.bc-qr img')?.src?.startsWith('data:image'))))
await shot('13-bind-code')

// 等待模拟扫码绑定成功（约 12 秒）
await sleep(12500)
t = await text()
check('bind success simulated', t.includes('绑定成功'))
await shot('14-bind-success')

// 医护个人二维码扫码注册
await page.goto(pathToFileURL(FILE).href + '#/patient/register?staffId=1&t=offline-demo', { waitUntil: 'load' })
await sleep(1000)
t = await text()
check('register page via staff qr', t.includes('患者扫码注册') && t.includes('填写患者与家属信息') && t.includes('李护士') && t.includes('家属信息'))
await page.evaluate(() => {
  const set = (ph, v) => { const el = [...document.querySelectorAll('input')].find(i => i.placeholder && i.placeholder.includes(ph)); if (el) { el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })) } }
  set('真实姓名', '扫码患者'); set('年龄', '58'); set('用于登录患者端', '13917170017'); set('ZY2026001', 'ZY2026099'); set('家属姓名', '王家属'); set('配偶', '配偶'); set('用于紧急联系', '13917170018')
})
await sleep(200)
await page.evaluate(() => { const r = [...document.querySelectorAll('.van-radio')].find(x => x.innerText.includes('男')); if (r) r.click() })
await sleep(200)
await clickText('button', '提交并完成绑定')
await sleep(1300)
t = await text()
check('register submitted', t.includes('注册成功') && t.includes('李护士') && t.includes('13917170017'))
await page.goto(pathToFileURL(FILE).href + '#/patient/register?staffId=1', { waitUntil: 'load' })
await page.reload({ waitUntil: 'load' })
await sleep(900)
check('register rejects missing token', (await text()).includes('二维码已失效'))

// 我的
await page.goto(pathToFileURL(FILE).href + '#/patient/mine', { waitUntil: 'load' })
await sleep(900)
check('mine page', (await text()).includes('退出登录'))
await shot('15-mine')

// 直接打开详情页（无历史记录）时，左上角返回应兜底回首页
const p2 = await browser.newPage()
await p2.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true })
await p2.evaluateOnNewDocument(() => localStorage.setItem('token_patient', 'offline-demo-token'))
await p2.goto(pathToFileURL(FILE).href + '#/patient/report', { waitUntil: 'load' })
await sleep(900)
await p2.click('.van-nav-bar__left')
await sleep(700)
check('detail back fallback -> home', p2.url().endsWith('#/patient') && (await p2.evaluate(() => document.body.innerText)).includes('您好，张三'), p2.url().split('#')[1])
await p2.close()

console.log(`\n合计 ${pass} passed, ${fail} failed; 外部网络请求: ${netReqs.length ? netReqs.join(',') : '0'}`)
console.log('errors:', errors.length ? errors.join(' | ') : 'none')
await browser.close()
process.exit(fail ? 1 : 0)
