// 管理端离线演示版验收：无网络环境下 file:// 直接打开单文件 HTML，逐页检查界面与关键交互
import puppeteer from 'puppeteer-core'
import { pathToFileURL } from 'url'

const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const FILE = process.env.OFFLINE_STAFF_FILE || 'C:/Users/q1525/WorkBuddy/spaces/2026_12_21_08-38-18/stoma-followup/frontend/dist-offline-staff/offline-staff.html'
const SHOTS = 'C:/Users/q1525/WorkBuddy/spaces/2026_12_21_08-38-18/stoma-followup/e2e/shots'

const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new', args: ['--no-sandbox'] })
const page = await browser.newPage()
await page.setViewport({ width: 1440, height: 900 })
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
const shot = n => page.screenshot({ path: `${SHOTS}/offline-staff-${n}.png` })
const base = pathToFileURL(FILE).href
const clickText = async (sel, kw) => {
  const list = await page.$$(sel)
  for (const el of list) { const t = await page.evaluate(e => e.textContent.trim(), el); if (t.includes(kw)) { await el.click(); return true } }
  return false
}
const fillLogin = async (username, password, captcha) => {
  await page.evaluate(({ username, password, captcha }) => {
    const inputs = document.querySelectorAll('input')
    const set = (el, v) => { el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })) }
    set(inputs[0], username); set(inputs[1], password); set(inputs[2], captcha)
  }, { username, password, captcha })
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

// ===== 1. 打开离线页：管理端登录 =====
await page.goto(base, { waitUntil: 'load' })
await sleep(1000)
let t = await text()
check('offline page loaded (staff login)', t.includes('造口术后随访管理系统') && t.includes('医护 / 科室负责人端') && page.url().includes('#/staff/login'), page.url().split('#')[1])
const cap = await readCaptcha()
check('captcha image with question', /^\d+ \+ \d+ = \?$/.test(cap.q), cap.q)
await shot('01-login')

// 错误验证码
await fillLogin('admin', '123456', '99')
await clickText('button', '登录'); await sleep(900)
t = await text()
check('wrong captcha rejected', t.includes('验证码错误或已过期'), '')
await sleep(700)
const cap2 = await readCaptcha()
await fillLogin('admin', '123456', cap2.ans)
await clickText('button', '登录'); await sleep(1600)
t = await text()
check('staff login -> dashboard', page.url().endsWith('#/staff') && t.includes('统计概览') && t.includes('在管患者') && t.includes('王主任'), page.url().split('#')[1])

// ===== 2. 统计概览 =====
check('dashboard sidebar groups', ['工作导航', '业务管理', '基础数据', '系统管理', '业务配置'].every(k => t.includes(k)) && t.includes('患者管理') && t.includes('随访管理') && t.includes('医院管理') && t.includes('角色与权限') && t.includes('满意度问卷'), '')
check('dashboard timepoint bars', ['D0', 'D7', 'D30', 'D90', 'D180'].every(k => t.includes(k)) && t.includes('各时点随访完成率（达标线 85%）') && t.includes('近 6 个月按时完成率') && t.includes('医护人员随访完成情况'))
await shot('02-dashboard')

// 指标下钻
await page.click('.stat.clickable'); await sleep(900)
t = await text()
check('kpi drill-down dialog', t.includes('在管患者明细') && t.includes('138****1111') && t.includes('导出 CSV'), '')
await page.click('.el-dialog__headerbtn'); await sleep(600)

// 导出 CSV
await clickText('button', '导出在管患者'); await sleep(1100)
t = await text()
check('export csv toast', t.includes('已导出 CSV'), '')
await sleep(1200)

// ===== 3. 患者管理 =====
await page.goto(base + '#/staff/patients', { waitUntil: 'load' }); await sleep(1300)
t = await text()
check('patients list', t.includes('患者档案') && t.includes('张三') && t.includes('李四') && t.includes('王五') && t.includes('已绑定'), '')
await clickText('.el-table__body button', '详情'); await sleep(1200)
t = await text()
check('patient detail drawer tabs', t.includes('患者详情 · 张三') && t.includes('档案与绑定') && t.includes('随访计划') && t.includes('康复报告') && t.includes('绑定历史'), '')
await shot('03-patient-drawer')

// ===== 4. 随访执行 =====
await page.goto(base + '#/staff/followups', { waitUntil: 'load' }); await sleep(1400)
t = await text()
check('followups todo list', t.includes('随访执行') && t.includes('逾期 (2)') && t.includes('已完成 (3)') && t.includes('王五'), '')
await page.evaluate(() => {
  const rows = document.querySelectorAll('.el-table__body tr')
  for (const r of rows) { if (r.innerText.includes('王五') && r.innerText.includes('D0')) { const btn = [...r.querySelectorAll('button')].find(b => b.innerText.includes('随访')); btn.click(); break } }
})
await sleep(1100)
t = await text()
check('followup dialog with scale questions', t.includes('随访 · 王五 · D0') && t.includes('出院前评估量表') && t.includes('您是否了解自己的造口类型及护理要点'), '')
await page.evaluate(() => { document.querySelectorAll('.q-item').forEach(qi => { const r = qi.querySelector('.el-radio'); if (r) r.click() }) })
await sleep(300)
await page.evaluate(() => {
  const inputs = [...document.querySelectorAll('.el-dialog input')]
  const late = inputs.find(i => i.placeholder && i.placeholder.includes('补录须填写原因'))
  if (late) { late.value = '患者外出未按时接听，补录'; late.dispatchEvent(new Event('input', { bubbles: true })) }
})
await sleep(200)
await clickText('.el-dialog button', '提交随访'); await sleep(1400)
t = await text()
check('followup submitted', t.includes('随访已提交') && t.includes('逾期 (1)'), '')
await shot('04-followup')
await clickText('.el-tabs__item', '随访计划'); await sleep(900)
t = await text()
check('followup plan templates tab', t.includes('任务名称') && t.includes('医护群组') && t.includes('随访策略') && t.includes('出院前评估'), '')
await clickText('.el-tabs__item', '随访记录'); await sleep(900)
t = await text()
check('followup records tab', t.includes('执行人') && t.includes('随访时间') && t.includes('王五'), '')
await clickText('.el-tabs__item', '随访执行'); await sleep(500)

// ===== 5. 预警处理 =====
await page.goto(base + '#/staff/warnings', { waitUntil: 'load' }); await sleep(1300)
t = await text()
check('warnings list', t.includes('预警处理') && t.includes('待处置') && t.includes('总分低于阈值'), '')
await clickText('.el-table__body button', '处置'); await sleep(800)
await page.evaluate(() => { const ta = document.querySelector('.el-dialog textarea'); if (ta) { ta.value = '已电话联系患者，指导更换造口袋'; ta.dispatchEvent(new Event('input', { bubbles: true })) } })
await sleep(200)
await clickText('.el-dialog button', '提交'); await sleep(1200)
t = await text()
check('warning handled', t.includes('已处置') && t.includes('已电话联系患者'), '')

// ===== 6. 人工咨询工单 =====
await page.goto(base + '#/staff/tickets', { waitUntil: 'load' }); await sleep(1300)
t = await text()
check('tickets list with emergency tag', t.includes('人工咨询工单') && t.includes('急症') && t.includes('已超时'), '')
await clickText('.el-table__body button', '回复'); await sleep(900)
await page.evaluate(() => { const ta = document.querySelector('.el-dialog textarea'); if (ta) { ta.value = '建议尽快到造口门诊就诊，出血量大请立即急诊。'; ta.dispatchEvent(new Event('input', { bubbles: true })) } })
await sleep(200)
await clickText('.el-dialog button', '提交回复'); await sleep(1200)
t = await text()
check('ticket replied', t.includes('回复成功'), '')
await shot('05-tickets')

// ===== 7. 量表与评分规则 =====
await page.goto(base + '#/staff/scales', { waitUntil: 'load' }); await sleep(1300)
t = await text()
check('scales list', t.includes('随访量表') && t.includes('出院前评估量表') && t.includes('健康教育效果量表') && t.includes('新增量表') && t.includes('通用'), '')
await clickText('.el-tabs__item', '评分规则与映射'); await sleep(900)
t = await text()
check('rules & mapping tab', t.includes('评分规则与映射') && t.includes('D0') && t.includes('SCALE_D180'), '')
await shot('06-rules')

// ===== 8. 健康宣教 / AI / 公益活动 / 满意度 =====
await page.goto(base + '#/staff/edu', { waitUntil: 'load' }); await sleep(1300)
t = await text()
check('edu articles', t.includes('健康宣教') && t.includes('造口袋更换七步法') && t.includes('已发布') && t.includes('草稿') && t.includes('推送给患者'), '')
await clickText('.el-tabs__item', '出院宣教'); await sleep(800)
t = await text()
check('edu discharge todo tab', t.includes('标记复评完成') && t.includes('复诊时间'), '')

await page.goto(base + '#/staff/ai', { waitUntil: 'load' }); await sleep(1300)
t = await text()
check('ai config tab', t.includes('AI 知识库与配置') && t.includes('系统提示词') && t.includes('Mock 开关') && t.includes('已发布知识'), '')
await clickText('.el-tabs__item', '知识库'); await sleep(900)
t = await text()
check('ai knowledge tab', t.includes('新增知识') && t.includes('造口脱垂') && t.includes('已发布'), '')
await clickText('.el-tabs__item', '问答记录'); await sleep(800)
t = await text()
check('ai qa records tab', t.includes('xyzzy 量子力学') && t.includes('造口袋多久换一次'), '')

await page.goto(base + '#/staff/activities', { waitUntil: 'load' }); await sleep(1300)
t = await text()
check('activities list', t.includes('公益活动') && t.includes('造口患者联谊会') && t.includes('世界造口日义诊') && t.includes('成果'), '')
await clickText('.el-table__body button', '名单'); await sleep(900)
t = await text()
check('activity signups dialog', t.includes('138****1111') && t.includes('报名'), '')
await shot('07-activity')

await page.goto(base + '#/staff/survey', { waitUntil: 'load' }); await sleep(1300)
t = await text()
check('survey questions tab', t.includes('问卷题目管理') && t.includes('单选题') && t.includes('建议题') && t.includes('保存问卷题目'), '')
await clickText('.el-tabs__item', '阶段与推送'); await sleep(900)
t = await text()
check('survey push tab', (t.includes('已推送') || t.includes('推送问卷')) && t.includes('李四') && t.includes('自动推送') && t.includes('阶段'), '')
await clickText('.el-tabs__item', '评价汇总'); await sleep(900)
t = await text()
check('survey summary tab', t.includes('已回收') && t.includes('均分') && t.includes('整体满意度'), '')
await shot('08-survey')

// ===== 9. 系统管理各标签 =====
const sysTabs = [
  ['users', '用户管理', 'doctor1'],
  ['roles', '角色与权限', '医护 · 权限矩阵'],
  ['staff', '医护人员管理', '李护士'],
  ['hospitals', '医院管理', '重庆医科大学附属第一医院'],
  ['dicts', '数据字典', '回肠造口'],
  ['logs', '操作日志', 'LOGIN']
]
for (const [tab, label, kw] of sysTabs) {
  await page.goto(base + `#/staff/system?tab=${tab}`, { waitUntil: 'load' }); await sleep(1400)
  t = await text()
  check(`system tab: ${tab}`, t.includes(label) && t.includes(kw), '')
}
check('system has no dept management tab', !(await text()).includes('科室管理'), '')
// 医护个人二维码弹窗
await page.goto(base + '#/staff/system?tab=staff', { waitUntil: 'load' }); await sleep(1400)
await page.evaluate(() => {
  const rows = document.querySelectorAll('.el-table__body tr')
  for (const r of rows) { const btn = [...r.querySelectorAll('button')].find(b => b.innerText.includes('个人二维码') && !b.disabled); if (btn) { btn.click(); break } }
})
await sleep(900)
t = await text()
check('staff qr dialog', t.includes('医护个人二维码') && t.includes('重新生成') && t.includes('下载二维码'), '')
const qrImgOk = await page.evaluate(() => { const i = document.querySelector('.qr-img'); return !!i && i.src.startsWith('data:image') })
check('staff qr image rendered', qrImgOk, '')
await page.click('.el-dialog__headerbtn'); await sleep(500)
// 角色权限保存
await page.goto(base + '#/staff/system?tab=roles', { waitUntil: 'load' }); await sleep(1500)
await clickText('.role-card', '医护'); await sleep(400)
await clickText('button', '保存权限'); await sleep(1100)
t = await text()
check('role permission saved', t.includes('权限已保存'), '')
await shot('09-roles')
// 日志详情
await page.goto(base + '#/staff/system?tab=logs', { waitUntil: 'load' }); await sleep(1400)
await clickText('.el-table__body button', '详情'); await sleep(800)
t = await text()
check('log detail dialog', t.includes('操作日志详情') && t.includes('日志编号') && t.includes('操作人'), '')
await page.click('.el-dialog__headerbtn'); await sleep(500)
await shot('10-logs')

// ===== 10. 退出后以医护身份登录（医护工作台） =====
await clickText('.header button', '退出'); await sleep(1200)
const cap3 = await readCaptcha()
await fillLogin('doctor1', '123456', cap3.ans)
await clickText('button', '登录'); await sleep(1600)
t = await text()
check('doctor login -> workbench', page.url().endsWith('#/staff') && t.includes('医护工作台') && t.includes('今日待随访') && t.includes('随访完成情况') && t.includes('扫码绑定'), page.url().split('#')[1])
check('doctor sidebar hides system menus', !t.includes('角色与权限') && !t.includes('数据字典'), '')
await shot('11-doctor-dashboard')

// ===== 11. 窄屏（手机）无横向溢出 =====
await page.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true })
for (const hash of ['#/staff', '#/staff/patients', '#/staff/system?tab=roles']) {
  await page.goto(base + hash, { waitUntil: 'load' }); await sleep(1400)
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  const tt = await text()
  check(`mobile no horizontal overflow ${hash}`, overflow <= 1 && tt.includes('造口随访'), `overflow=${overflow}`)
}
await shot('12-mobile')

check('no external network requests', netReqs.length === 0, netReqs.slice(0, 3).join(' '))
check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '))

await browser.close()
console.log(`\n合计 ${pass} passed, ${fail} failed; 外部网络请求: ${netReqs.length}`)
console.log('errors:', errors.length ? errors.slice(0, 5).join('\n') : 'none')
process.exit(fail > 0 ? 1 : 0)
