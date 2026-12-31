// 患者端 / 管理端离线演示：用本地内存/浏览器存储模拟后端接口，所有数据不出本机
import { api } from '../api'
import { handleStaff, resetStaffData } from './staff-mock'

const KEY = 'stoma_offline_demo_v1'
const iso = (d = new Date()) => new Date(d).toISOString()
const addHours = (h, base = new Date()) => new Date(base.getTime() + h * 3600 * 1000)
const addDays = (d, base = new Date()) => new Date(base.getTime() + d * 86400 * 1000)
const day = (d) => new Date(d).toISOString().slice(0, 10)

const QUESTIONS = [
  { id: 101, seq: 1, type: 'SINGLE', content: '您目前更换造口袋的频率是？', options: JSON.stringify([{ label: '每 1-2 天更换一次', score: 20 }, { label: '每 3-5 天更换一次', score: 20 }, { label: '超过 7 天未更换', score: 0, warning: true }]) },
  { id: 102, seq: 2, type: 'SINGLE', content: '造口周围皮肤是否有红肿、破损或渗液？', options: JSON.stringify([{ label: '皮肤完好，无不适', score: 20 }, { label: '轻微发红，无破损', score: 12 }, { label: '明显红肿、破损或渗液', score: 0, warning: true }]) },
  { id: 103, seq: 3, type: 'SINGLE', content: '造口黏膜颜色如何？', options: JSON.stringify([{ label: '红润、有光泽', score: 20 }, { label: '偏白或偏暗', score: 10 }, { label: '发黑或苍白', score: 0, warning: true }]) },
  { id: 104, seq: 4, type: 'MULTI', content: '以下哪些情况您能做到？（可多选）', options: JSON.stringify([{ label: '饮食规律，细嚼慢咽', score: 7 }, { label: '避免提举重物', score: 7 }, { label: '每天观察造口及排泄物', score: 6 }, { label: '出现腹胀腹痛及时联系医护', score: 0 }]) },
  { id: 105, seq: 5, type: 'SINGLE', content: '您对目前造口护理知识的掌握程度？', options: JSON.stringify([{ label: '完全掌握', score: 20 }, { label: '基本掌握', score: 14 }, { label: '不太清楚', score: 6 }]) }
]

const ARTICLES = [
  {
    id: 1, title: '造口袋更换流程：一步一步教你做', category: '造口护理', source: '造口治疗室', pinned: true, publishedAt: '2026-11-20T09:00:00',
    content: '一、准备工作\n备齐新造口袋、底盘、造口量尺、剪刀、温水、软毛巾、护肤粉或防漏膏，洗手并戴好手套。\n\n二、取下旧造口袋\n一手轻按皮肤，一手自上而下缓慢揭除底盘，不要用力撕扯，避免损伤皮肤。\n\n三、清洁造口及周围皮肤\n用温水湿润的软毛巾由外向内轻轻擦洗，不要使用酒精、碘伏等刺激性消毒剂；皮肤完全晾干后再贴新底盘。\n\n四、测量与裁剪\n用造口量尺测量造口根部直径，底盘开口比造口大 1-2mm，裁剪后用手指将内缘抚平。\n\n五、粘贴与加固\n底盘对准造口贴牢，由内向外按压 30 秒，天冷时可用手掌温热底盘；两件式造口袋扣好袋口，检查是否密封。\n\n六、观察与记录\n观察造口颜色（正常为红润）、排泄物性状及周围皮肤情况，如有异常及时联系医护。'
  },
  {
    id: 2, title: '造口周围皮肤发红怎么办？', category: '皮肤护理', source: '伤口造口门诊', publishedAt: '2026-11-10T09:00:00',
    content: '造口周围皮肤发红最常见的原因是底盘裁剪过大导致排泄物刺激，或揭除底盘时用力过猛造成机械性损伤。\n\n处理建议：\n1. 重新测量造口直径，底盘开口只比造口大 1-2mm，避免皮肤暴露；\n2. 皮肤有轻微破损时，清洁晾干后撒少量护肤粉，再使用皮肤保护膜；\n3. 皮肤不平整或凹陷处使用防漏膏填平，防止渗漏；\n4. 不要频繁更换底盘，一般 2-3 天更换一次，渗漏时及时更换；\n5. 如出现明显红肿、渗液、异味或发热，请及时到伤口造口门诊就诊。'
  },
  {
    id: 3, title: '造口患者饮食指导', category: '饮食指导', source: '营养科', publishedAt: '2026-10-28T09:00:00',
    content: '术后早期以清淡、易消化、少渣饮食为主，少量多餐，逐步过渡到普通饮食。\n\n日常建议：\n· 细嚼慢咽，规律进食，避免暴饮暴食；\n· 多饮水，每天 1500-2000ml，预防便秘；\n· 少吃容易产气的食物：豆类、洋葱、碳酸饮料、啤酒等；\n· 少吃容易产生异味的食物：大蒜、韭菜、鱼类等；\n· 回肠造口患者需注意补充水分和电解质，出现稀水样便时及时就医；\n· 如出现腹胀、腹痛、停止排气排便，请立即就医。'
  },
  {
    id: 4, title: '什么时候需要立即就医？', category: '急症识别', source: '造口治疗室', publishedAt: '2026-10-15T09:00:00',
    content: '出现以下情况请立即就医或拨打 120，不要等待线上回复：\n\n1. 造口大出血或持续渗血；\n2. 造口黏膜发黑、苍白或失去光泽；\n3. 造口脱垂明显加重或回纳困难；\n4. 剧烈腹痛、腹胀、呕吐、停止排气排便；\n5. 发热超过 38.5℃ 或寒战；\n6. 晕厥、意识模糊、明显脱水表现。\n\n夜间或节假日可前往急诊，并主动告知医生您是造口患者。'
  }
]

const ACTIVITIES = [
  { id: 1, title: '造口病友互助交流会', status: 'OPEN', startTime: '2027-01-08T14:30:00', location: '门诊楼 3 层 健康宣教室', quota: 30, description: '邀请造口治疗师现场讲解更换技巧，病友分享居家护理经验，现场提供一对一咨询。' },
  { id: 2, title: '冬季造口皮肤护理公益讲座', status: 'OPEN', startTime: '2026-12-26T10:00:00', location: '住院部 2 层 示教室', quota: 20, description: '讲解冬季皮肤干燥、瘙痒的护理要点，免费发放护理手册。' }
]

const SURVEY_QUESTIONS = [
  { id: 1, title: '您对随访提醒的及时性是否满意？', type: 'SINGLE', options: [{ id: 11, label: '非常满意', score: 5 }, { id: 12, label: '满意', score: 4 }, { id: 13, label: '一般', score: 3 }, { id: 14, label: '不满意', score: 1 }] },
  { id: 2, title: '您对医护人员回复咨询的速度是否满意？', type: 'SINGLE', options: [{ id: 21, label: '非常满意', score: 5 }, { id: 22, label: '满意', score: 4 }, { id: 23, label: '一般', score: 3 }, { id: 24, label: '不满意', score: 1 }] },
  { id: 3, title: '您对健康宣教内容的实用性是否满意？', type: 'SINGLE', options: [{ id: 31, label: '非常满意', score: 5 }, { id: 32, label: '满意', score: 4 }, { id: 33, label: '一般', score: 3 }, { id: 34, label: '不满意', score: 1 }] },
  { id: 4, title: '您对随访服务的总体满意度？', type: 'SINGLE', options: [{ id: 41, label: '非常满意', score: 5 }, { id: 42, label: '满意', score: 4 }, { id: 43, label: '一般', score: 3 }, { id: 44, label: '不满意', score: 1 }] },
  { id: 5, title: '您还有哪些意见或建议？', type: 'TEXT', options: [] }
]

const defaultState = () => ({
  token: null,
  user: null,
  reads: {},
  signups: {},
  tickets: [
    { id: 1, type: '造口护理', description: '造口袋底盘边缘总是翘起，是否需要更换型号？', emergency: false, status: 'REPLIED', createdAt: '2026-11-30T09:12:00', dueAt: '2026-12-01T09:12:00', reply: '建议先测量造口根部直径，选择底盘开口比造口大 1-2mm 的型号；如皮肤不平整可使用防漏膏。', repliedAt: '2026-11-30T10:05:00' }
  ],
  records: {
    1: { totalScore: 100, maxScore: 100, masteryRate: 1, level: '良好', makeup: false, lateReason: '', actualDate: '2026-06-01', advice: '出院评估掌握良好，请按宣教内容做好居家护理，按时随访。', answers: JSON.stringify([{ question: '出院前评估：更换造口袋流程掌握情况', score: 40, warning: false }, { question: '造口周围皮肤观察要点', score: 30, warning: false }, { question: '急症识别与就医时机', score: 30, warning: false }]) },
    2: { totalScore: 84, maxScore: 100, masteryRate: 0.84, level: '良好', makeup: false, lateReason: '', actualDate: '2026-06-08', advice: '整体掌握良好，注意底盘裁剪不要过大，保持皮肤干燥。', answers: JSON.stringify([{ question: '造口袋更换频率是否合适', score: 20, warning: false }, { question: '造口周围皮肤情况', score: 12, warning: false }, { question: '造口黏膜颜色', score: 20, warning: false }, { question: '日常护理注意事项', score: 20, warning: false }, { question: '护理知识掌握程度', score: 12, warning: false }]) },
    3: { totalScore: 92, maxScore: 100, masteryRate: 0.92, level: '良好', makeup: false, lateReason: '', actualDate: '2026-07-01', advice: '护理情况良好，请继续保持规律更换与观察。', answers: JSON.stringify([{ question: '更换造口袋的频率', score: 20, warning: false }, { question: '造口周围皮肤是否红肿破损', score: 20, warning: false }, { question: '造口黏膜颜色', score: 20, warning: false }, { question: '日常护理注意事项', score: 20, warning: false }, { question: '护理知识掌握程度', score: 12, warning: false }]) },
    5: { totalScore: 96, maxScore: 100, masteryRate: 0.96, level: '良好', makeup: false, lateReason: '', actualDate: '2026-11-28', advice: '半年随访掌握情况优秀，请继续保持，如有不适随时咨询。', answers: JSON.stringify([{ question: '更换造口袋的频率', score: 20, warning: false }, { question: '造口周围皮肤是否红肿破损', score: 20, warning: false }, { question: '造口黏膜颜色', score: 20, warning: false }, { question: '日常护理注意事项', score: 20, warning: false }, { question: '护理知识掌握程度', score: 16, warning: false }]) }
  },
  plans: [
    { id: 1, timepoint: 'D0', mode: 'CLINIC', planDate: '2026-06-01', status: 'DONE', makeup: false },
    { id: 2, timepoint: 'D7', mode: 'PHONE', planDate: '2026-06-08', status: 'DONE', makeup: false },
    { id: 3, timepoint: 'D30', mode: 'ONLINE', planDate: '2026-07-01', status: 'DONE', makeup: false },
    { id: 4, timepoint: 'D90', mode: 'ONLINE', planDate: '2026-08-30', status: 'PENDING', makeup: false },
    { id: 5, timepoint: 'D180', mode: 'CLINIC', planDate: '2026-11-28', status: 'DONE', makeup: false }
  ],
  surveyPush: { id: 1, status: 'PENDING', pushedAt: '2026-11-28T10:00:00', submittedAt: null, answers: null },
  bind: null
})

function load() {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) return { ...defaultState(), ...JSON.parse(raw) }
  } catch (e) { /* 忽略损坏的本地数据 */ }
  return defaultState()
}
let state = load()
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state)) } catch (e) { /* 隐私模式等场景忽略 */ }
}

export function resetDemoData() {
  state = defaultState()
  resetStaffData()
  try { localStorage.removeItem(KEY) } catch (e) {}
}

const patient = { id: 1, name: '张三', gender: 'M', age: 62, phone: '13800001111', inpatientNo: 'ZY2026001' }
const surgery = { dischargeDate: '2026-06-01', stomaType: '乙状结肠单腔造口', surgeryName: '直肠癌根治术（Miles 术）' }

function ok(data) { return { code: 0, message: 'success', data } }
function fail(message, code = 1) { return { code, message } }

function levelOf(rate) { return rate >= 0.8 ? '良好' : rate >= 0.6 ? '一般' : '需强化' }

function buildReport() {
  const items = state.plans.map(p => ({ timepoint: p.timepoint, planDate: p.planDate, status: p.status }))
  const donePlans = state.plans.filter(p => p.status === 'DONE')
  const onTime = donePlans.filter(p => !p.makeup).length
  const scaleItems = donePlans.filter(p => state.records[p.id]).map(p => ({ timepoint: p.timepoint, masteryRate: state.records[p.id].masteryRate }))
  const warnings = []
  donePlans.forEach(p => {
    const r = state.records[p.id]
    if (!r) return
    try {
      const arr = JSON.parse(r.answers || '[]')
      if (arr.some(a => a.warning)) warnings.push({ createdAt: r.actualDate + 'T10:00:00', reason: `${p.timepoint} 随访量表出现需就医提示，已电话联系并指导处理` })
    } catch (e) {}
  })
  const submitted = state.surveyPush.status === 'SUBMITTED'
  let avgScore = null
  if (submitted) {
    try {
      const arr = JSON.parse(state.surveyPush.answers || '[]').filter(a => a.score)
      avgScore = arr.length ? Math.round(arr.reduce((s, a) => s + a.score, 0) / arr.length * 10) / 10 : null
    } catch (e) {}
  }
  const dims = { '更换技巧': 0.92, '皮肤护理': 0.86, '饮食管理': 0.9, '急症识别': 0.88 }
  const dimensionTrend = donePlans.filter(p => p.timepoint === 'D30' || p.timepoint === 'D90' || p.timepoint === 'D180').map(p => ({ timepoint: p.timepoint, dimensions: Object.fromEntries(Object.entries(dims).map(([k, v]) => [k, Math.round(v * 100)])) }))
  return {
    patientName: patient.name, inpatientNo: patient.inpatientNo, stomaType: surgery.stomaType, dischargeDate: surgery.dischargeDate, generatedAt: iso(),
    followup: { insufficient: false, onTimeRate: state.plans.length ? Math.round(onTime * 100 / state.plans.length) : 0, done: donePlans.length, total: state.plans.length, onTime, items },
    scale: { insufficient: scaleItems.length === 0, note: '完成在线量表评估后可查看趋势', items: scaleItems, dimensionTrend: scaleItems.length >= 2 ? dimensionTrend : [] },
    warning: { count: warnings.length, handled: warnings.length, items: warnings },
    satisfaction: submitted && avgScore != null ? { insufficient: false, avgScore, maxScore: 5 } : { insufficient: true, note: '尚未提交满意度问卷，提交后可查看评分' },
    advice: [
      '继续按 2-3 天一次的频率更换造口袋，底盘开口比造口大 1-2mm；',
      '保持造口周围皮肤清洁干燥，出现红肿、破损或渗液及时就诊；',
      '饮食规律、细嚼慢咽，少吃产气及易产生异味的食物，多饮水；',
      '避免提举重物和剧烈运动，可进行散步等轻度活动；',
      '如出现造口发黑、大出血、剧烈腹痛等情况，请立即就医或拨打 120。'
    ],
    disclaimer: '本报告由离线演示数据生成，仅用于展示随访档案与康复趋势，不构成医疗诊断或治疗建议。'
  }
}

function aiAnswer(q) {
  const text = String(q || '')
  const emergency = /(大出血|出血|发黑|变黑|晕倒|晕厥|剧烈腹痛|疼得厉害|休克|脱垂|呕血|便血)/.test(text)
  if (emergency) {
    return {
      answer: '您描述的情况可能属于急症，请立即前往医院急诊或拨打 120，不要等待线上回复。前往医院时请主动告知医生您是造口患者。',
      sources: [], needHuman: true, emergencyHit: true
    }
  }
  if (/(更换|换袋|多久换|换一次|频率|底盘|裁剪)/.test(text)) {
    return {
      answer: '造口袋一般 2-3 天更换一次；如出现渗漏、底盘翘起或皮肤不适时应及时更换。更换时先测量造口根部直径，底盘开口比造口大 1-2mm，粘贴后由内向外按压 30 秒。具体步骤可查看《造口袋更换流程：一步一步教你做》。',
      sources: [{ id: 1, title: '造口袋更换流程：一步一步教你做', source: '造口治疗室', updatedAt: '2026-11-20T09:00:00' }],
      needHuman: false, emergencyHit: false
    }
  }
  if (/(饮食|吃什么|能不能吃|忌口|水果|蔬菜)/.test(text)) {
    return {
      answer: '术后饮食以清淡、易消化为主，少量多餐、细嚼慢咽。建议少吃豆类、洋葱、碳酸饮料等易产气食物，以及大蒜、韭菜等易产生异味的食物；每天饮水 1500-2000ml。如出现腹胀、腹痛、停止排气排便，请及时就医。',
      sources: [{ id: 3, title: '造口患者饮食指导', source: '营养科', updatedAt: '2026-10-28T09:00:00' }],
      needHuman: false, emergencyHit: false
    }
  }
  if (/(红肿|发红|皮肤|瘙痒|破损|渗液|过敏)/.test(text)) {
    return {
      answer: '造口周围皮肤发红常见于底盘开口过大导致排泄物刺激，或揭除底盘时用力过猛。建议重新测量造口直径、裁剪底盘时只比造口大 1-2mm；轻微破损可清洁晾干后撒护肤粉并使用皮肤保护膜；如红肿明显、渗液或有异味，请及时到伤口造口门诊就诊。',
      sources: [{ id: 2, title: '造口周围皮肤发红怎么办？', source: '伤口造口门诊', updatedAt: '2026-11-10T09:00:00' }],
      needHuman: false, emergencyHit: false
    }
  }
  if (/(复查|随访|什么时候|预约|门诊)/.test(text)) {
    return {
      answer: '造口患者一般在出院后 D0、D7、D30、D90、D180 进行随访，您可在“随访”页查看各时点计划与完成情况。复查请携带出院记录和造口护理用品，具体时间以主管医生安排为准。',
      sources: [{ id: 1, title: '造口袋更换流程：一步一步教你做', source: '造口治疗室', updatedAt: '2026-11-20T09:00:00' }],
      needHuman: false, emergencyHit: false
    }
  }
  return {
    answer: '抱歉，离线演示版知识库暂未覆盖该问题，您可以点击下方按钮申请人工咨询，由医护人员为您解答。',
    sources: [], needHuman: true, emergencyHit: false
  }
}

function handle(config) {
  const method = (config.method || 'get').toLowerCase()
  const url = (config.url || '').split('?')[0]
  const params = config.params || {}
  let body = {}
  try { body = typeof config.data === 'string' ? JSON.parse(config.data || '{}') : (config.data || {}) } catch (e) {}
  let m = null

  // 管理端页面（#/staff/...）走管理端 mock；患者端页面（#/patient/...）走患者端 mock
  const hashPath = typeof location !== 'undefined' ? String(location.hash || '').replace(/^#/, '') : ''
  if (hashPath.startsWith('/staff')) return handleStaff(method, url, params, body)

  // ---- 登录 / 退出 ----
  if (method === 'post' && url === '/api/auth/login') {
    if (!/^1[3-9]\d{9}$/.test(String(body.username || ''))) return fail('请输入正确的手机号')
    if (body.password !== '123456') return fail('密码错误（离线演示版初始密码为 123456）')
    const name = body.username === '13800001111' ? '张三' : patient.name
    state.token = 'offline-demo-token'
    state.user = { id: 1, username: body.username, realName: name, role: 'PATIENT' }
    save()
    return ok({ token: state.token, user: state.user })
  }
  if (method === 'post' && url === '/api/auth/logout') {
    state.token = null; state.user = null; save()
    return ok(null)
  }

  // ---- 患者首页 / 我的 ----
  if (method === 'get' && url === '/api/patient/me') {
    return ok({ patient, plans: state.plans })
  }
  if (method === 'get' && /^\/api\/patients\/\d+$/.test(url)) {
    return ok({ patient, surgery })
  }

  // ---- 健康宣教 ----
  if (method === 'get' && url === '/api/patient/edu/articles') {
    return ok(ARTICLES.map(a => ({ ...a, content: undefined, read: !!state.reads[a.id] })))
  }
  const am = url.match(/^\/api\/patient\/edu\/articles\/(\d+)$/)
  if (method === 'get' && am) {
    const a = ARTICLES.find(x => x.id === Number(am[1]))
    if (!a) return fail('宣教文章不存在', 404)
    const readAt = state.reads[a.id] || iso()
    state.reads[a.id] = readAt
    save()
    return ok({ article: a, readAt })
  }

  // ---- 随访计划 ----
  if (method === 'get' && url === '/api/patient/plans') {
    return ok(state.plans.map(p => ({ plan: p, record: state.records[p.id] || null })))
  }
  const pm = url.match(/^\/api\/patient\/plans\/(\d+)$/)
  if (method === 'get' && pm) {
    const p = state.plans.find(x => x.id === Number(pm[1]))
    if (!p) return fail('随访计划不存在', 404)
    return ok({ plan: p, questions: p.mode === 'ONLINE' ? QUESTIONS : [], record: state.records[p.id] || null })
  }
  const sm = url.match(/^\/api\/patient\/plans\/(\d+)\/submit$/)
  if (method === 'post' && sm) {
    const p = state.plans.find(x => x.id === Number(sm[1]))
    if (!p) return fail('随访计划不存在', 404)
    if (p.status === 'DONE') return fail('该随访已完成，提交后不可修改')
    const incoming = Array.isArray(body.answers) ? body.answers : []
    if (incoming.length < QUESTIONS.length) return fail('请完成全部题目')
    let total = 0; let warn = false
    const answers = incoming.map((a, i) => {
      const q = QUESTIONS[i]
      const sc = Number(a.score) || 0
      total += sc
      if (a.warning) warn = true
      return { question: q ? q.content : `第 ${i + 1} 题`, score: sc, warning: !!a.warning, optionIndex: a.optionIndex }
    })
    const rate = Math.round(total / 100 * 100) / 100
    const late = p.planDate < day(new Date())
    state.records[p.id] = {
      totalScore: total, maxScore: 100, masteryRate: rate, level: levelOf(rate),
      makeup: late, lateReason: body.lateReason || '', actualDate: day(new Date()),
      advice: warn ? '存在需要关注的问题，主管医护将在 24 小时内联系您；如出现造口发黑、大出血、剧烈腹痛请立即就医。' : '护理情况良好，请继续保持规律更换与观察，按时完成后续随访。',
      answers: JSON.stringify(answers)
    }
    p.status = 'DONE'
    p.makeup = late
    save()
    return ok({ record: state.records[p.id] })
  }

  // ---- 在线咨询：智能问答 ----
  if (method === 'post' && url === '/api/patient/ai/ask') {
    const q = String(body.question || '').trim()
    if (!q) return fail('请输入问题')
    return ok(aiAnswer(q))
  }

  // ---- 人工咨询工单 ----
  if (method === 'get' && url === '/api/patient/tickets') {
    return ok([...state.tickets].sort((a, b) => b.id - a.id))
  }
  if (method === 'post' && url === '/api/patient/tickets') {
    if (!body.type) return fail('请选择问题类型')
    if (!String(body.description || '').trim()) return fail('请填写问题描述')
    const id = state.tickets.reduce((m, t) => Math.max(m, t.id), 0) + 1
    const createdAt = iso()
    const t = { id, type: body.type, description: body.description, emergency: !!body.emergency, status: 'PENDING', createdAt, dueAt: iso(addHours(body.emergency ? 2 : 24)), reply: null, repliedAt: null }
    state.tickets.push(t)
    save()
    return ok(t)
  }

  // ---- 公益活动 ----
  if (method === 'get' && url === '/api/patient/activities') {
    return ok(ACTIVITIES.map(a => {
      const mine = state.signups[a.id] || null
      const used = Object.values(state.signups).filter(Boolean).filter(s => s.activityId === a.id).length
      return { activity: a, remaining: Math.max(0, a.quota - used), signed: !!mine, mySignup: mine }
    }))
  }
  const sg = url.match(/^\/api\/patient\/activities\/(\d+)\/signup$/)
  if (method === 'post' && sg) {
    const a = ACTIVITIES.find(x => x.id === Number(sg[1]))
    if (!a) return fail('活动不存在', 404)
    if (a.status !== 'OPEN') return fail('活动报名已截止')
    if (!String(body.name || '').trim()) return fail('请填写姓名')
    if (!/^1[3-9]\d{9}$/.test(String(body.phone || ''))) return fail('请填写正确的手机号')
    if (state.signups[a.id]) return fail('您已报名该活动')
    const used = Object.values(state.signups).filter(Boolean).filter(s => s.activityId === a.id).length
    if (used >= a.quota) return fail('名额已满')
    state.signups[a.id] = { activityId: a.id, name: body.name, phone: body.phone, createdAt: iso() }
    save()
    return ok(state.signups[a.id])
  }

  // ---- 满意度问卷 ----
  if (method === 'get' && url === '/api/patient/survey') {
    return ok({ push: state.surveyPush, questions: SURVEY_QUESTIONS })
  }
  const sv = url.match(/^\/api\/patient\/survey\/(\d+)\/submit$/)
  if (method === 'post' && sv) {
    if (state.surveyPush.status === 'SUBMITTED') return fail('问卷已提交，不可修改')
    const incoming = Array.isArray(body.answers) ? body.answers : []
    const out = []
    for (const q of SURVEY_QUESTIONS) {
      const a = incoming.find(x => x.questionId === q.id)
      if (q.type === 'SINGLE') {
        if (!a || !a.optionId) return fail(`请完成：${q.title}`)
        const o = q.options.find(x => x.id === a.optionId)
        if (!o) return fail(`请完成：${q.title}`)
        out.push({ questionId: q.id, title: q.title, type: 'SINGLE', label: o.label, score: o.score })
      } else {
        out.push({ questionId: q.id, title: q.title, type: 'TEXT', text: (a && a.text) || '' })
      }
    }
    state.surveyPush.status = 'SUBMITTED'
    state.surveyPush.submittedAt = iso()
    state.surveyPush.answers = JSON.stringify(out)
    save()
    return ok(state.surveyPush)
  }

  // ---- 康复报告 ----
  if (method === 'get' && url === '/api/patient/reports') {
    return ok(buildReport())
  }

  // ---- 绑定码（离线演示：生成 6 位码，约 12 秒后模拟医护扫码成功） ----
  if (method === 'post' && url === '/api/patient/bind-code') {
    if (!/^1[3-9]\d{9}$/.test(String(body.phone || ''))) return fail('请输入正确的手机号')
    if (!String(body.inpatientNo || '').trim()) return fail('请输入住院号')
    const code = String(Math.floor(100000 + Math.random() * 900000))
    state.bind = { code, createdAt: Date.now(), expireAt: iso(addDays(1)) }
    save()
    return ok({ code, expireAt: state.bind.expireAt, qrContent: `https://demo.offline/staff/bind?code=${code}` })
  }
  if (method === 'get' && url === '/api/patient/bind-status') {
    const b = state.bind
    if (!b || b.code !== String(params.code || '')) return ok({ valid: false, bound: false })
    const expired = new Date(b.expireAt).getTime() < Date.now()
    const bound = Date.now() - b.createdAt > 12000
    return ok({ valid: !expired, bound })
  }

  // ---- 患者扫描医护二维码注册（离线演示：返回演示医护人员并模拟注册成功） ----
  if ((m = url.match(/^\/api\/patient\/register\/staff\/(\d+)$/)) && method === 'get') {
    if (!params.t) return fail('二维码已失效，请向医护人员索取最新二维码')
    return ok({ id: Number(m[1]), name: '李护士', title: '造口治疗师', role: 'DOCTOR', deptName: '肠外科', hospitalName: '重庆医科大学附属第一医院' })
  }
  if (method === 'post' && url === '/api/patient/register') {
    if (!body.staffId) return fail('缺少医护人员编号')
    if (!body.t) return fail('二维码已失效，请向医护人员索取最新二维码')
    if (!body.name || !body.gender || !body.phone || !body.inpatientNo) return fail('姓名、性别、手机号、住院号必填')
    if (!/^1[3-9]\d{9}$/.test(String(body.phone))) return fail('手机号格式不正确')
    if (!body.familyName || !body.familyRelation || !body.familyPhone) return fail('家属姓名、关系、联系电话必填')
    if (!/^1[3-9]\d{9}$/.test(String(body.familyPhone))) return fail('家属手机号格式不正确')
    return ok({ patientId: 9001, username: body.phone, name: body.name, staffName: '李护士' })
  }

  return { __status: 404, code: 404, message: `离线演示版未实现接口：${method.toUpperCase()} ${url}` }
}

export function installOfflineMock() {
  api.defaults.adapter = async (config) => {
    await new Promise(r => setTimeout(r, 120))
    const res = handle(config)
    if (res && res.__blob) {
      const blob = new Blob([res.__blob.content], { type: res.__blob.type })
      return { data: blob, status: 200, statusText: 'OK', headers: {}, config, request: {} }
    }
    const status = res.__status || 200
    if (res.__status) delete res.__status
    // 模拟真实 HTTP 的序列化：每次返回全新对象，保证前端拿到的是独立数据
    const data = JSON.parse(JSON.stringify(res))
    return { data, status, statusText: status === 200 ? 'OK' : 'ERROR', headers: {}, config, request: {} }
  }
}
