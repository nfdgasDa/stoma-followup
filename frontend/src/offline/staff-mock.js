// 管理端离线演示：用本地内存 + localStorage 模拟管理端 / 医护端接口，所有数据不出本机
import { STAFF_SEED } from './staff-seed'

const KEY = 'stoma_offline_staff_v1'
const clone = o => JSON.parse(JSON.stringify(o))
const nowIso = () => new Date().toISOString()
const pad = n => String(n).padStart(2, '0')
const day = d => { const x = new Date(d); return `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}` }
const minute = d => { const x = new Date(d); return `${day(x)} ${pad(x.getHours())}:${pad(x.getMinutes())}` }
const ok = data => ({ code: 0, message: 'success', data })
const fail = (message, code = 1) => ({ code, message })
const maskPhone = p => (p && /^\d{11}$/.test(String(p)) ? String(p).slice(0, 3) + '****' + String(p).slice(7) : p)
const genderLabel = g => (g === 'M' ? '男' : g === 'F' ? '女' : g || '—')

function seedState() {
  const s = clone(STAFF_SEED)
  s.eduTodos = [
    { id: 1, patientId: 1, content: '造口护理、饮食、活动、并发症预警、复诊时间', mode: '示范', retellResult: 'RETEACH', recheckPlan: '出院后3天电话复述造口更换步骤', recheckDate: '2027-01-02', recheckDone: false }
  ]
  s.records = {}
  s.auth = null
  s.pwd = { admin: '123456', doctor1: '123456' }
  s.captcha = null
  s.seq = { user: 100, patient: 10, dept: 10, hosp: 10, dict: 100, log: 6000, activity: 10, knowledge: 100, edu: 10, surveyPush: 100, assessment: 10, dischargeEdu: 10, signup: 10, warn: 10, template: 10 }
  s.surveyStages = [
    { id: 1, code: 'D0', title: '出院前阶段', sort: 1, enabled: true },
    { id: 2, code: 'D7', title: '出院后 1 周', sort: 2, enabled: true },
    { id: 3, code: 'D30', title: '出院后 1 个月', sort: 3, enabled: true },
    { id: 4, code: 'D90', title: '出院后 3 个月', sort: 4, enabled: true },
    { id: 5, code: 'D180', title: '出院后 6 个月（末期总评）', sort: 5, enabled: true }
  ]
  s.surveyAutoPush = false
  s.eduPushes = {}
  s.planTemplates = [
    ['出院前评估', 'FOLLOWUP', 'D0', 0, 'CLINIC', '主管医护', '出院当日完成；逾期 1 天提醒'],
    ['健康教育效果评价', 'EDU', 'D7', 7, 'ONLINE', '主管医护', '出院后第 7 天；逾期 3 天推送复评'],
    ['自我护理能力评估', 'FOLLOWUP', 'D30', 30, 'PHONE', '科室医护组', '出院后第 30 天；逾期 7 天升级失访风险'],
    ['心理社会适应评估', 'FOLLOWUP', 'D90', 90, 'PHONE', '造口专科护士', '出院后第 90 天；逾期 7 天升级失访风险'],
    ['原发病监测与总评', 'REVIEW', 'D180', 180, 'PHONE', '造口专科护士', '出院后第 180 天；完成后推送满意度问卷']
  ].map((d, i) => ({ id: i + 1, name: d[0], taskType: d[1], timepoint: d[2], offsetDays: d[3], mode: d[4], staffGroup: d[5], strategy: d[6], enabled: true, scaleId: (s.scales.find(x => x.scale.timepoint === d[2]) || {}).scale?.id || null, createdAt: nowIso() }))
  if (!Array.isArray(s.eduPushes._list)) s.eduPushes = { _list: [] }
  return s
}

function load() {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) return { ...seedState(), ...JSON.parse(raw) }
  } catch (e) { /* 忽略损坏的本地数据 */ }
  return seedState()
}
let state = load()
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state)) } catch (e) { /* 隐私模式忽略 */ }
}
export function resetStaffData() {
  state = seedState()
  try { localStorage.removeItem(KEY) } catch (e) {}
}

function addLog(type, target, result = '成功', detail = null) {
  const a = state.auth || {}
  state.logs.unshift({ id: ++state.seq.log, userId: a.id || 1, userName: a.username || 'admin', type, target, result, ip: '127.0.0.1', createdAt: nowIso(), detail })
  if (state.logs.length > 200) state.logs.length = 200
}
function rolePerms(role) {
  const r = state.roles.roles.find(x => x.role === role)
  return r ? [...(r.permissions || [])] : []
}
function buildUser(u) {
  return {
    id: u.id, username: u.username, realName: u.realName, role: u.role, deptId: u.deptId,
    permissions: u.role === 'HEAD' ? rolePerms('HEAD') : rolePerms(u.role === 'PATIENT' ? 'PATIENT' : 'DOCTOR'),
    mustChangePwd: !!u.mustChangePwd
  }
}
function deptName(id) { return (state.departments.find(d => d.id === id) || {}).name || null }
function userName(id) { return (state.users.find(u => u.id === id) || {}).realName || null }
function userView(u) {
  return {
    id: u.id, username: u.username, realName: u.realName, role: u.role, deptId: u.deptId, status: u.status,
    phone: maskPhone(u.phone), staffNo: u.staffNo || null, title: u.title || null, locked: !!u.locked,
    lockedUntil: u.lockedUntil || null, deptName: deptName(u.deptId), mustChangePwd: !!u.mustChangePwd
  }
}
function patientName(id) { return (state.patients.find(p => p.id === id) || {}).name || `#${id}` }
function staffView(u) {
  if (!u.qrToken) u.qrToken = 'offline' + String(u.id).padStart(4, '0')
  return { ...userView(u), qrToken: u.qrToken, qrContent: `https://demo.offline/patient/register?staffId=${u.id}&t=${u.qrToken}` }
}

// ---------- 验证码 ----------
function makeCaptcha() {
  const a = 2 + Math.floor(Math.random() * 7)
  const b = 1 + Math.floor(Math.random() * 7)
  const id = 'cap-' + Date.now() + '-' + Math.floor(Math.random() * 1000)
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='120' height='40' viewBox='0 0 120 40'><rect width='100%' height='100%' rx='6' fill='#f2f6fc'/><text x='60' y='21' font-size='19' font-family='Arial' font-weight='bold' fill='#2f5d8a' text-anchor='middle' dominant-baseline='middle'>${a} + ${b} = ?</text></svg>`
  state.captcha = { id, answer: String(a + b), at: Date.now() }
  save()
  return { captchaId: id, question: `${a} + ${b} = ?`, expireSeconds: 300, image: 'data:image/svg+xml;base64,' + btoa(svg) }
}

// ---------- 评分/规则 ----------
function levelOf(rate) {
  const pass = Number(state.rules.passRate), warn = Number(state.rules.warnRate)
  return rate >= pass ? '良好' : rate >= warn ? '一般' : '需强化'
}
function rulesView() {
  const base = clone(state.rules)
  base.mappings = base.mappings.map(m => {
    const sc = state.scales.find(x => x.scale.timepoint === m.timepoint)
    return sc ? { ...m, scaleId: sc.scale.id, scaleName: sc.scale.name, code: sc.scale.code, maxScore: sc.scale.maxScore, questionCount: sc.questions.length, enabled: sc.scale.enabled } : m
  })
  return base
}
function scaleByTimepoint(tp) { return state.scales.find(x => x.scale.timepoint === tp) || null }
function optionMax(q) {
  try {
    const opts = JSON.parse(q.options || '[]')
    if (q.type === 'MULTI') return opts.reduce((s, o) => s + Math.max(0, Number(o.score) || 0), 0)
    return opts.reduce((m, o) => Math.max(m, Number(o.score) || 0), 0)
  } catch (e) { return 0 }
}

// ---------- 随访详情 ----------
function fupDetail(planId) {
  const row = state.fupTodo.find(x => x.planId === planId)
  if (!row) return null
  const sc = scaleByTimepoint(row.timepoint)
  const detail = state.patientDetails[row.patientId] || {}
  return {
    plan: {
      id: row.planId, patientId: row.patientId, timepoint: row.timepoint, planDate: row.planDate, originalPlanDate: row.planDate,
      status: row.status, mode: row.mode, scaleId: sc ? sc.scale.id : null, adjustReason: row.adjustReason || null,
      readAt: row.readAt || null, remindedAt: row.remindedAt || null, completedAt: row.completedAt || null,
      actualDate: row.actualDate || null, lateReason: row.lateReason || null, makeup: row.makeup == null ? null : row.makeup,
      createdAt: row.createdAt || nowIso()
    },
    patient: {
      id: row.patientId, name: row.patientName, gender: detail.gender || 'M', age: detail.age || 60, phone: detail.phone || '',
      inpatientNo: row.inpatientNo, address: detail.address || null, familyName: detail.familyName || null,
      familyRelation: detail.familyRelation || null, familyPhone: detail.familyPhone || null,
      deptId: detail.deptId || 1, doctorId: detail.doctorId || null, status: 'ACTIVE', userId: 9, createdAt: detail.createdAt || nowIso()
    },
    questions: sc ? sc.questions : [],
    scale: sc ? sc.scale : null,
    record: state.records[planId] || null
  }
}

// ---------- 概览派生 ----------
function overviewView() {
  const o = clone(state.overview)
  o.pendingWarnings = state.warnings.filter(w => w.status === 'PENDING').length
  o.totalPatients = state.patients.length
  o.newThisMonth = state.patients.length - 3 + (STAFF_SEED.overview.newThisMonth || 0)
  const bound = state.patients.filter(p => p.bound).length
  o.bindRate = state.patients.length ? Math.round(bound * 1000 / state.patients.length) / 10 : 0
  o.today = { ...o.today, warnings: state.warnings.filter(w => w.status === 'PENDING').length }
  return o
}
function detailView(type) {
  if (type === 'warnings') {
    const rows = state.warnings.filter(w => w.status === 'PENDING').map(w => ({
      id: w.id, patientName: patientName(w.patientId), reason: w.reason, createdAt: minute(w.createdAt)
    }))
    return { type, title: '待处理预警明细', columns: state.details.warnings.columns, rows, total: rows.length }
  }
  if (type === 'surveys') {
    return { type, title: '满意度有效样本明细', columns: state.details.surveys.columns, rows: state.details.surveys.rows, total: state.details.surveys.rows.length }
  }
  const d = state.details[type] || state.details.patients
  return clone(d)
}
function csvOf(type) {
  const d = detailView(type)
  const esc = v => { const s = v == null ? '' : String(v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s }
  const lines = [d.columns.map(c => esc(c.label)).join(',')]
  d.rows.forEach(r => lines.push(d.columns.map(c => esc(r[c.key])).join(',')))
  return { filename: `${d.title}.csv`, content: '\uFEFF' + lines.join('\r\n') + '\r\n', count: d.rows.length }
}

// ---------- 患者详情 ----------
function patientDetailOf(id) {
  if (state.patientDetails[id]) return state.patientDetails[id]
  const p = state.patients.find(x => x.id === id)
  if (!p) return null
  state.patientDetails[id] = { ...p, surgery: null, plans: [], bindings: [] }
  return state.patientDetails[id]
}
function genericReport(id) {
  const p = state.patients.find(x => x.id === id)
  const d = patientDetailOf(id)
  const plans = (d && d.plans) || []
  const done = plans.filter(x => x.status === 'DONE')
  return {
    patientId: id, patientName: p ? p.name : `#${id}`, inpatientNo: p ? p.inpatientNo : '', stomaType: (d && d.surgery && d.surgery.stomaType) || '—',
    dischargeDate: (d && d.surgery && d.surgery.dischargeDate) || null, generatedAt: nowIso(),
    disclaimer: '本报告仅汇总您的随访记录与自评数据，用于健康管理与护理参考，不构成医学诊断或治疗意见；如有不适请及时就医或联系您的医护人员。',
    followup: { total: plans.length, done: done.length, onTime: done.filter(x => !x.makeup).length, onTimeRate: plans.length ? Math.round(done.length * 1000 / plans.length) / 10 : 0, insufficient: plans.length === 0, items: plans.map(x => ({ timepoint: x.timepoint, planDate: x.planDate, status: x.status, actualDate: x.actualDate || null, makeup: !!x.makeup })) },
    scale: { insufficient: true, items: [], dimensionTrend: [] },
    warning: { count: 0, handled: 0, items: [] },
    satisfaction: { insufficient: true, avgScore: null, maxScore: 5 },
    advice: ['请按随访计划完成出院后 7 天、1 个月、3 个月、6 个月的随访评估，并按时复查。', '日常注意造口周围皮肤清洁干燥，底盘裁剪较造口大 1～2mm，发现渗漏及时更换。']
  }
}

// ---------- 主处理 ----------
export function handleStaff(method, url, params, body) {
  const p = params || {}
  const b = body || {}
  let m

  // ===== 认证 =====
  if (method === 'get' && url === '/api/auth/captcha') return ok(makeCaptcha())
  if (method === 'post' && url === '/api/auth/login') {
    const username = String(b.username || '').trim()
    if (b.captchaId || b.captchaCode) {
      const c = state.captcha
      if (!c || c.id !== b.captchaId || c.answer !== String(b.captchaCode || '').trim() || Date.now() - c.at > 300000) {
        state.captcha = null; save()
        return fail('验证码错误或已过期，请刷新后重试')
      }
      state.captcha = null
    }
    const u = state.users.find(x => x.username === username && x.role !== 'PATIENT')
    if (!u || state.pwd[username] !== b.password) return fail('账号或密码错误')
    if (u.status !== 'ACTIVE') return fail('账号已停用，请联系科室负责人')
    state.auth = buildUser(u)
    addLog('LOGIN', '用户:' + username)
    save()
    return ok({ token: 'offline-staff-' + username, user: state.auth })
  }
  if (method === 'post' && url === '/api/auth/logout') {
    addLog('LOGOUT', '用户:' + ((state.auth || {}).username || ''))
    state.auth = null; save()
    return ok(null)
  }
  if (method === 'get' && url === '/api/auth/me') {
    if (!state.auth) return fail('未登录', 401)
    const fresh = state.users.find(x => x.username === state.auth.username)
    if (fresh) state.auth = buildUser(fresh)
    return ok(state.auth)
  }
  if (method === 'post' && url === '/api/auth/change-password') {
    const username = (state.auth || {}).username
    if (!username) return fail('未登录', 401)
    if (state.pwd[username] !== b.oldPassword) return fail('原密码错误')
    if (String(b.newPassword || '').length < 6) return fail('新密码至少 6 位')
    state.pwd[username] = b.newPassword
    addLog('CHANGE_PWD', '用户:' + username)
    save()
    return ok(null)
  }

  // ===== 管理端概览 =====
  if (method === 'get' && url === '/api/admin/overview') return ok(overviewView())
  if (method === 'get' && url === '/api/admin/overview/detail') return ok(detailView(p.type || 'patients'))
  if (method === 'get' && url === '/api/admin/overview/export') {
    const csv = csvOf(p.type || 'patients')
    addLog('EXPORT', '统计明细:' + csv.filename)
    save()
    return { __blob: { content: csv.content, type: 'text/csv;charset=utf-8', filename: csv.filename } }
  }

  // ===== 用户与医护 =====
  if (method === 'get' && url === '/api/admin/users') {
    let list = state.users.map(userView)
    if (p.role) list = list.filter(u => u.role === p.role || (p.role === 'DOCTOR' && u.role === 'STAFF'))
    if (p.status) list = list.filter(u => u.status === p.status)
    if (p.keyword) { const kw = String(p.keyword); list = list.filter(u => (u.realName || '').includes(kw) || (u.username || '').includes(kw) || (u.staffNo || '').includes(kw)) }
    return ok(list)
  }
  if (method === 'get' && url === '/api/admin/staff') {
    return ok(state.users.filter(u => u.role !== 'PATIENT').map(staffView))
  }
  if (method === 'post' && url === '/api/admin/users') {
    if (!b.username || !b.realName) return fail('账号、姓名必填')
    if (state.users.some(u => u.username === b.username)) return fail('账号已存在')
    const u = { id: ++state.seq.user, username: b.username, realName: b.realName, role: b.role || 'DOCTOR', deptId: b.deptId || 1, status: 'ACTIVE', phone: b.phone && !String(b.phone).includes('*') ? b.phone : null, staffNo: b.staffNo || null, title: b.title || null, locked: false, lockedUntil: null, mustChangePwd: true }
    state.users.push(u); state.pwd[u.username] = '123456'
    addLog('CREATE_USER', '用户:' + u.username)
    save()
    return ok(userView(u))
  }
  if ((m = url.match(/^\/api\/admin\/users\/(\d+)$/)) && method === 'put') {
    const u = state.users.find(x => x.id === Number(m[1]))
    if (!u) return fail('用户不存在', 404)
    if (b.realName !== undefined) u.realName = b.realName
    if (b.role !== undefined && u.role !== 'HEAD') u.role = b.role
    if (b.deptId !== undefined) u.deptId = b.deptId
    if (b.staffNo !== undefined) u.staffNo = b.staffNo
    if (b.title !== undefined) u.title = b.title
    if (b.phone && !String(b.phone).includes('*')) u.phone = b.phone
    addLog('UPDATE_USER', '用户:' + u.username)
    save()
    return ok(userView(u))
  }
  if ((m = url.match(/^\/api\/admin\/users\/(\d+)\/reset-password$/)) && method === 'post') {
    const u = state.users.find(x => x.id === Number(m[1]))
    if (!u) return fail('用户不存在', 404)
    state.pwd[u.username] = '123456'; u.mustChangePwd = true
    addLog('RESET_PWD', '用户:' + u.username)
    save()
    return ok(null)
  }
  if ((m = url.match(/^\/api\/admin\/users\/(\d+)\/toggle$/)) && method === 'post') {
    const u = state.users.find(x => x.id === Number(m[1]))
    if (!u) return fail('用户不存在', 404)
    if (u.role === 'HEAD') return fail('科室负责人账号不可停用')
    u.status = u.status === 'ACTIVE' ? 'DISABLED' : 'ACTIVE'
    addLog('TOGGLE_USER', '用户:' + u.username)
    save()
    return ok(userView(u))
  }
  if ((m = url.match(/^\/api\/admin\/users\/(\d+)\/unlock$/)) && method === 'post') {
    const u = state.users.find(x => x.id === Number(m[1]))
    if (!u) return fail('用户不存在', 404)
    u.locked = false; u.lockedUntil = null; u.failCount = 0
    addLog('UNLOCK_USER', '用户:' + u.username)
    save()
    return ok(userView(u))
  }
  if ((m = url.match(/^\/api\/admin\/users\/(\d+)\/regenerate-qr$/)) && method === 'post') {
    const u = state.users.find(x => x.id === Number(m[1]))
    if (!u) return fail('用户不存在', 404)
    if (u.role === 'PATIENT') return fail('患者账号没有个人二维码')
    u.qrToken = 'offline' + Math.random().toString(36).slice(2, 8)
    addLog('REGEN_QR', '医护:' + u.username, '重新生成个人二维码，旧二维码立即失效')
    save()
    return ok(staffView(u))
  }
  if ((m = url.match(/^\/api\/admin\/users\/(\d+)$/)) && method === 'delete') {
    const idx = state.users.findIndex(x => x.id === Number(m[1]))
    if (idx < 0) return fail('用户不存在', 404)
    const u = state.users[idx]
    if (u.role === 'HEAD') return fail('科室负责人账号不可删除')
    if (u.role !== 'PATIENT') {
      const cnt = state.patients.filter(x => x.doctorId === u.id).length
      if (cnt > 0) return fail('该医护人员名下仍有在管患者（' + cnt + ' 人），不可删除，可改为停用')
    }
    state.users.splice(idx, 1)
    addLog('DELETE_USER', '用户:' + u.username)
    save()
    return ok(null)
  }

  // ===== 角色与权限 =====
  if (method === 'get' && url === '/api/admin/roles') {
    const roles = state.roles.roles.map(r => ({
      ...r,
      memberCount: state.users.filter(u => u.role === r.role || (r.role === 'DOCTOR' && u.role === 'STAFF')).length
    }))
    return ok({ roles, catalog: state.roles.catalog })
  }
  if ((m = url.match(/^\/api\/admin\/roles\/([A-Z]+)$/)) && method === 'put') {
    const role = m[1]
    const r = state.roles.roles.find(x => x.role === role)
    if (!r) return fail('角色不存在', 404)
    if (role === 'HEAD') return fail('科室负责人固定拥有全部权限，不可修改')
    const perms = Array.isArray(b.permissions) ? b.permissions : []
    r.permissions = [...new Set(perms)]
    addLog('UPDATE_ROLE', '角色:' + role)
    save()
    return ok(r)
  }

  // ===== 医院 / 科室 =====
  if (method === 'get' && url === '/api/admin/hospitals') return ok(state.hospitals)
  if (method === 'post' && url === '/api/admin/hospitals') {
    if (!b.name) return fail('医院名称必填')
    const h = { id: ++state.seq.hosp, name: b.name, level: b.level || '', address: b.address || '', phone: b.phone || '', status: 'ACTIVE' }
    state.hospitals.push(h); addLog('CREATE_HOSPITAL', '医院:' + h.name); save()
    return ok(h)
  }
  if ((m = url.match(/^\/api\/admin\/hospitals\/(\d+)$/)) && method === 'put') {
    const h = state.hospitals.find(x => x.id === Number(m[1]))
    if (!h) return fail('医院不存在', 404)
    if (b.status === 'DISABLED' && state.departments.some(d => d.hospitalId === h.id)) return fail('该医院下仍有科室，不能停用')
    Object.assign(h, { name: b.name ?? h.name, level: b.level ?? h.level, address: b.address ?? h.address, phone: b.phone ?? h.phone })
    if (b.status) h.status = b.status
    addLog('UPDATE_HOSPITAL', '医院:' + h.name); save()
    return ok(h)
  }
  if (method === 'get' && url === '/api/admin/departments') return ok(state.departments)
  if (method === 'post' && url === '/api/admin/departments') {
    if (!b.name) return fail('科室名称必填')
    const d = { id: ++state.seq.dept, hospitalId: b.hospitalId || state.hospitals[0]?.id || 1, name: b.name, intro: b.intro || '', status: 'ACTIVE' }
    state.departments.push(d); addLog('CREATE_DEPT', '科室:' + d.name); save()
    return ok(d)
  }
  if ((m = url.match(/^\/api\/admin\/departments\/(\d+)$/)) && method === 'put') {
    const d = state.departments.find(x => x.id === Number(m[1]))
    if (!d) return fail('科室不存在', 404)
    if (b.status === 'DISABLED') {
      const staffCount = state.users.filter(u => u.deptId === d.id && u.role !== 'PATIENT' && u.status === 'ACTIVE').length
      const patientCount = state.patients.filter(x => x.deptId === d.id && x.status === 'ACTIVE').length
      if (staffCount > 0 || patientCount > 0) return fail(`该科室仍有在职医护 ${staffCount} 人、在管患者 ${patientCount} 人，不能停用`)
    }
    if (b.name !== undefined) d.name = b.name
    if (b.hospitalId !== undefined) d.hospitalId = b.hospitalId
    if (b.intro !== undefined) d.intro = b.intro
    if (b.status) d.status = b.status
    addLog(b.status === 'DISABLED' ? 'DISABLE_DEPT' : 'UPDATE_DEPT', '科室:' + d.name); save()
    return ok(d)
  }

  // ===== 数据字典 =====
  if (method === 'get' && url === '/api/admin/dicts') {
    const list = p.type ? state.dicts.filter(x => x.type === p.type) : state.dicts
    return ok([...list].sort((a, b2) => a.type === b2.type ? (a.sort - b2.sort) : a.type.localeCompare(b2.type)))
  }
  if (method === 'post' && url === '/api/admin/dicts') {
    if (!b.type || !b.label || !b.value) return fail('类型、标签、值必填')
    const row = { id: ++state.seq.dict, type: b.type, label: b.label, value: b.value, sort: Number(b.sort) || 1, enabled: b.enabled !== false }
    state.dicts.push(row); addLog('CREATE_DICT', `字典:${row.type}/${row.label}`); save()
    return ok(row)
  }
  if ((m = url.match(/^\/api\/admin\/dicts\/(\d+)$/)) && method === 'put') {
    const row = state.dicts.find(x => x.id === Number(m[1]))
    if (!row) return fail('字典项不存在', 404)
    Object.assign(row, { label: b.label ?? row.label, value: b.value ?? row.value, sort: b.sort ?? row.sort, enabled: b.enabled ?? row.enabled })
    addLog('UPDATE_DICT', `字典:${row.type}/${row.label}`); save()
    return ok(row)
  }

  // ===== 操作日志 =====
  if (method === 'get' && url === '/api/admin/logs') {
    let list = state.logs
    if (p.userName) list = list.filter(l => String(l.userName || '').includes(String(p.userName)))
    if (p.type) list = list.filter(l => l.type === p.type)
    if (p.from) list = list.filter(l => String(l.createdAt).slice(0, 10) >= p.from)
    if (p.to) list = list.filter(l => String(l.createdAt).slice(0, 10) <= p.to)
    return ok(list)
  }

  // ===== 评分规则 =====
  if (method === 'get' && url === '/api/admin/rules') return ok(rulesView())
  if (method === 'put' && url === '/api/admin/rules') {
    const pass = Number(b.passRate), warn = Number(b.warnRate)
    if (!(pass > 0 && pass <= 1) || !(warn > 0 && warn < 1)) return fail('阈值须在 0~1 之间')
    if (warn >= pass) return fail('预警阈值必须小于达标线')
    state.rules.passRate = pass; state.rules.warnRate = warn
    addLog('UPDATE_RULES', `评分规则:达标${pass}/预警${warn}`); save()
    return ok(rulesView())
  }

  // ===== 量表 =====
  if (method === 'get' && url === '/api/scales') return ok(state.scales)
  if (method === 'post' && url === '/api/scales') {
    if (!b.name || !String(b.name).trim()) return fail('量表名称必填')
    if (!b.code || !String(b.code).trim()) return fail('量表编码必填')
    if (state.scales.some(x => x.scale.code === String(b.code).trim())) return fail('量表编码已存在')
    const id = state.scales.reduce((mx, x) => Math.max(mx, x.scale.id), 0) + 1
    const sc = { id, code: String(b.code).trim(), name: b.name, timepoint: b.timepoint || 'D7', description: b.description || '', maxScore: 0, enabled: b.enabled !== false, disease: b.disease || '通用', deptId: b.deptId || null }
    state.scales.push({ scale: sc, questions: [] })
    addLog('CREATE_SCALE', '量表:' + sc.name); save()
    return ok(sc)
  }
  if ((m = url.match(/^\/api\/scales\/(\d+)$/)) && method === 'put') {
    const sc = state.scales.find(x => x.scale.id === Number(m[1]))
    if (!sc) return fail('量表不存在', 404)
    if (b.name !== undefined) sc.scale.name = b.name
    if (b.description !== undefined) sc.scale.description = b.description
    if (b.enabled !== undefined) sc.scale.enabled = !!b.enabled
    if (b.timepoint !== undefined) sc.scale.timepoint = b.timepoint
    if (b.disease !== undefined) sc.scale.disease = b.disease
    if (b.deptId !== undefined) sc.scale.deptId = b.deptId
    addLog('UPDATE_SCALE', '量表:' + sc.scale.name); save()
    return ok(sc.scale)
  }
  if ((m = url.match(/^\/api\/scales\/(\d+)\/toggle$/)) && method === 'post') {
    const sc = state.scales.find(x => x.scale.id === Number(m[1]))
    if (!sc) return fail('量表不存在', 404)
    sc.scale.enabled = !sc.scale.enabled
    addLog(sc.scale.enabled ? 'ENABLE_SCALE' : 'DISABLE_SCALE', '量表:' + sc.scale.name); save()
    return ok(sc.scale)
  }
  if ((m = url.match(/^\/api\/scales\/(\d+)\/questions$/)) && method === 'put') {
    const sc = state.scales.find(x => x.scale.id === Number(m[1]))
    if (!sc) return fail('量表不存在', 404)
    const qs = Array.isArray(b) ? b : []
    let max = 0
    sc.questions = qs.map((q, i) => {
      const item = { id: (sc.questions[i] && sc.questions[i].id) || (sc.scale.id * 100 + i + 1), scaleId: sc.scale.id, seq: i + 1, content: q.content, type: q.type || 'SINGLE', dimension: q.dimension || '', options: typeof q.options === 'string' ? q.options : JSON.stringify(q.options || []), maxScore: optionMax(q), enabled: true }
      max += item.maxScore
      return item
    })
    sc.scale.maxScore = max
    addLog('UPDATE_SCALE_QUESTIONS', '量表:' + sc.scale.name); save()
    return ok(sc.questions)
  }
  if ((m = url.match(/^\/api\/scales\/(\d+)$/)) && method === 'delete') {
    const idx = state.scales.findIndex(x => x.scale.id === Number(m[1]))
    if (idx < 0) return fail('量表不存在', 404)
    const sc = state.scales[idx]
    const referenced = state.fupTodo.some(x => x.timepoint === sc.scale.timepoint) || Object.keys(state.records || {}).some(k => state.records[k] && state.fupTodo.some(x => x.planId === Number(k) && x.timepoint === sc.scale.timepoint))
    if (referenced || state.scales.length <= 1) {
      sc.scale.enabled = false
      addLog('DISABLE_SCALE', '量表:' + sc.scale.name); save()
      return ok(sc.scale)
    }
    state.scales.splice(idx, 1)
    addLog('DELETE_SCALE', '量表:' + sc.scale.name); save()
    return ok(null)
  }
  // ===== 随访计划模板 =====
  if (method === 'get' && url === '/api/plan-templates') {
    return ok(state.planTemplates.map(t => ({ template: t, scaleName: (state.scales.find(x => x.scale.id === t.scaleId) || {}).scale?.name || null })))
  }
  if (method === 'post' && url === '/api/plan-templates') {
    if (!b.name || !String(b.name).trim()) return fail('任务名称必填')
    if (!b.taskType) return fail('任务类型必选')
    if (!b.timepoint) return fail('随访时点必填')
    if (b.offsetDays == null || Number(b.offsetDays) < 0) return fail('随访策略（出院后第 N 天）须为非负整数')
    if (!b.staffGroup || !String(b.staffGroup).trim()) return fail('随访医护人员群组必选')
    if (!b.mode) return fail('随访方式必选')
    const t = { id: ++state.seq.template, name: b.name, taskType: b.taskType, timepoint: b.timepoint, offsetDays: Number(b.offsetDays), scaleId: b.scaleId || null, staffGroup: b.staffGroup, mode: b.mode, strategy: b.strategy || '', enabled: b.enabled !== false, createdAt: nowIso() }
    state.planTemplates.push(t); state.planTemplates.sort((a, c) => a.offsetDays - c.offsetDays)
    addLog('CREATE_PLAN_TEMPLATE', '随访计划:' + t.name); save()
    return ok(t)
  }
  if ((m = url.match(/^\/api\/plan-templates\/(\d+)$/)) && method === 'put') {
    const t = state.planTemplates.find(x => x.id === Number(m[1]))
    if (!t) return fail('随访计划不存在', 404)
    if (!b.name || !String(b.name).trim()) return fail('任务名称必填')
    if (!b.staffGroup || !String(b.staffGroup).trim()) return fail('随访医护人员群组必选')
    Object.assign(t, { name: b.name, taskType: b.taskType, timepoint: b.timepoint, offsetDays: Number(b.offsetDays), scaleId: b.scaleId || null, staffGroup: b.staffGroup, mode: b.mode, strategy: b.strategy || '', enabled: b.enabled !== false })
    state.planTemplates.sort((a, c) => a.offsetDays - c.offsetDays)
    addLog('UPDATE_PLAN_TEMPLATE', '随访计划:' + t.name); save()
    return ok(t)
  }
  if ((m = url.match(/^\/api\/plan-templates\/(\d+)$/)) && method === 'delete') {
    const idx = state.planTemplates.findIndex(x => x.id === Number(m[1]))
    if (idx < 0) return fail('随访计划不存在', 404)
    const t = state.planTemplates[idx]; state.planTemplates.splice(idx, 1)
    addLog('DELETE_PLAN_TEMPLATE', '随访计划:' + t.name); save()
    return ok(null)
  }
  // ===== 随访记录查询 =====
  if (method === 'get' && url === '/api/followup-records') {
    const rows = []
    state.fupTodo.filter(x => x.group === 'DONE' || x.status === 'DONE').forEach((x, i) => {
      const pt = state.patientDetails[x.patientId] || {}
      const docName = (state.users.find(u => u.id === pt.doctorId) || {}).realName || pt.doctorName || '李护士'
      const rec = state.records[x.planId] || {}
      rows.push({ id: 1000 + x.planId, planId: x.planId, patientId: x.patientId, patientName: x.patientName, doctorId: pt.doctorId || 2, doctorName: docName, timepoint: x.timepoint, mode: x.mode, filledBy: 'STAFF', scaleName: (state.scales.find(sc => sc.scale.timepoint === x.timepoint) || {}).scale?.name || null, totalScore: rec.totalScore ?? 88, maxScore: rec.maxScore ?? 100, masteryRate: rec.masteryRate ?? 0.88, level: rec.level || '良好', chiefComplaint: rec.chiefComplaint || '', advice: rec.advice || '按计划完成随访，情况稳定', makeup: !!x.makeup, lateReason: x.lateReason || null, actualDate: x.actualDate || x.planDate, createdAt: (x.actualDate || x.planDate) + 'T10:00:00', answers: rec.answers || JSON.stringify([{ question: '随访评估题目', dimension: '综合', score: 20, warning: false }]) })
    })
    let out = rows
    if (p.keyword) out = out.filter(r => (r.patientName || '').includes(String(p.keyword)))
    if (p.doctorId) out = out.filter(r => r.doctorId === Number(p.doctorId))
    if (p.from) out = out.filter(r => r.actualDate >= p.from)
    if (p.to) out = out.filter(r => r.actualDate <= p.to)
    out.sort((a, c) => String(c.createdAt).localeCompare(String(a.createdAt)))
    return ok(out)
  }

  // ===== 随访执行 =====
  if (method === 'get' && url === '/api/followups/todo') {
    let list = state.fupTodo
    if (p.group) list = list.filter(x => x.group === p.group)
    if (p.keyword) { const kw = String(p.keyword); list = list.filter(x => (x.patientName || '').includes(kw) || (x.inpatientNo || '').includes(kw)) }
    return ok(list)
  }
  if ((m = url.match(/^\/api\/followups\/(\d+)$/)) && method === 'get') {
    const d = fupDetail(Number(m[1]))
    if (!d) return fail('随访计划不存在', 404)
    return ok(d)
  }
  if ((m = url.match(/^\/api\/followups\/(\d+)\/record$/)) && method === 'post') {
    const planId = Number(m[1])
    const row = state.fupTodo.find(x => x.planId === planId)
    const detail = fupDetail(planId)
    if (!row || !detail) return fail('随访计划不存在', 404)
    if (row.status === 'DONE') return fail('该随访已完成，不可重复提交')
    const sc = detail.scale
    const max = sc ? sc.maxScore : 0
    const incoming = Array.isArray(b.answers) ? b.answers : []
    if (incoming.length < (detail.questions || []).length) return fail('请完成全部题目')
    let total = 0, warn = false
    const answers = incoming.map(a => {
      const q = (detail.questions || []).find(x => x.id === a.questionId) || {}
      const sc2 = Number(a.score) || 0
      total += sc2
      if (a.warning) warn = true
      return { questionId: a.questionId, question: q.content || '', dimension: q.dimension || '', score: sc2, warning: !!a.warning }
    })
    const rate = max ? Math.round(total * 100 / max) / 100 : 0
    const late = row.planDate < day(new Date())
    const record = {
      id: Date.now(), planId, patientId: row.patientId, timepoint: row.timepoint, mode: row.mode, filledBy: 'STAFF', scaleId: sc ? sc.id : null,
      totalScore: total, maxScore: max, masteryRate: rate, level: levelOf(rate), answers: JSON.stringify(answers),
      chiefComplaint: b.chiefComplaint || '', advice: b.advice || '', makeup: late, lateReason: b.lateReason || null,
      actualDate: day(new Date()), createdAt: nowIso()
    }
    state.records[planId] = record
    row.status = 'DONE'; row.group = 'DONE'; row.unread = false
    row.completedAt = record.createdAt; row.actualDate = record.actualDate; row.makeup = late; row.lateReason = b.lateReason || null
    if (rate < Number(state.rules.warnRate) || warn) {
      const reason = `${warn ? '命中预警症状 ' : ''}总分低于阈值(掌握率${Math.round(rate * 100)}%)`
      state.warnings.unshift({ id: ++state.seq.warn + 10, patientId: row.patientId, planId, recordId: record.id, reason, status: 'PENDING', result: null, handledBy: null, handledAt: null, createdAt: nowIso() })
    }
    addLog('FOLLOWUP_RECORD', `随访:${row.patientName} ${row.timepoint}`, '成功', `得分${total}/${max}（${record.level}）`)
    save()
    return ok(record)
  }
  if ((m = url.match(/^\/api\/followups\/(\d+)\/remind$/)) && method === 'post') {
    const row = state.fupTodo.find(x => x.planId === Number(m[1]))
    if (!row) return fail('随访计划不存在', 404)
    if (row.reminded) return fail('该计划已催办过，不可重复催办')
    row.reminded = true; row.remindedAt = nowIso()
    addLog('FOLLOWUP_REMIND', `随访催办:${row.patientName} ${row.timepoint}`); save()
    return ok(row)
  }
  if ((m = url.match(/^\/api\/followups\/(\d+)\/adjust$/)) && method === 'put') {
    const row = state.fupTodo.find(x => x.planId === Number(m[1]))
    if (!row) return fail('随访计划不存在', 404)
    if (!b.reason) return fail('请填写调整原因')
    if (b.planDate) { row.planDate = b.planDate }
    if (b.mode) { row.mode = b.mode }
    row.adjustReason = b.reason
    addLog('FOLLOWUP_ADJUST', `随访调整:${row.patientName} ${row.timepoint}`); save()
    return ok(row)
  }

  // ===== 预警 =====
  if (method === 'get' && url === '/api/warnings') {
    return ok(p.status ? state.warnings.filter(w => w.status === p.status) : state.warnings)
  }
  if ((m = url.match(/^\/api\/warnings\/(\d+)\/handle$/)) && method === 'post') {
    const w = state.warnings.find(x => x.id === Number(m[1]))
    if (!w) return fail('预警不存在', 404)
    if (!String(b.result || '').trim()) return fail('请填写处置结果')
    w.status = 'HANDLED'; w.result = b.result; w.handledBy = (state.auth || {}).id || 1; w.handledAt = nowIso()
    addLog('HANDLE_WARNING', `预警:${patientName(w.patientId)}`); save()
    return ok(w)
  }

  // ===== 工单 =====
  if (method === 'get' && url === '/api/tickets') {
    const list = [...state.tickets].sort((a, b2) => (b2.ticket.emergency ? 1 : 0) - (a.ticket.emergency ? 1 : 0))
    return ok(p.status ? list.filter(r => r.ticket.status === p.status) : list)
  }
  if ((m = url.match(/^\/api\/tickets\/(\d+)\/reply$/)) && method === 'post') {
    const row = state.tickets.find(r => r.ticket.id === Number(m[1]))
    if (!row) return fail('工单不存在', 404)
    if (!String(b.reply || '').trim()) return fail('请填写回复内容')
    if (row.ticket.status === 'REPLIED') return fail('该工单已回复')
    row.ticket.reply = b.reply; row.ticket.status = 'REPLIED'; row.ticket.repliedAt = nowIso(); row.ticket.repliedBy = (state.auth || {}).id || 1
    addLog('REPLY_TICKET', `工单:${row.ticket.ticketNo}`); save()
    return ok(row)
  }

  // ===== 健康宣教 =====
  if (method === 'get' && url === '/api/edu/articles') {
    const list = p.status ? state.edu.filter(r => r.article.status === p.status) : state.edu
    return ok(list.map(r => ({ ...r, pushCount: (state.eduPushes._list || []).filter(x => x.articleId === r.article.id).length })))
  }
  if ((m = url.match(/^\/api\/edu\/articles\/(\d+)\/push$/)) && method === 'post') {
    const row = state.edu.find(r => r.article.id === Number(m[1]))
    if (!row) return fail('文章不存在', 404)
    if (row.article.status !== 'PUBLISHED') return fail('仅已发布的文章可推送，请先发布')
    const ids = Array.isArray(b.patientIds) && b.patientIds.length ? b.patientIds.map(Number) : state.patients.map(x => x.id)
    let pushed = 0
    for (const pid of ids) {
      if ((state.eduPushes._list || []).some(x => x.articleId === row.article.id && x.patientId === pid)) continue
      state.eduPushes._list.push({ id: Date.now() + pushed, articleId: row.article.id, patientId: pid, patientName: patientName(pid), pushedBy: (state.auth || {}).id || 1, pushedAt: nowIso() })
      pushed++
    }
    addLog('EDU_PUSH', '宣教文章:' + row.article.title, '推送' + pushed + '人'); save()
    return ok({ pushed, pushCount: state.eduPushes._list.filter(x => x.articleId === row.article.id).length })
  }
  if ((m = url.match(/^\/api\/edu\/articles\/(\d+)\/pushes$/)) && method === 'get') {
    return ok((state.eduPushes._list || []).filter(x => x.articleId === Number(m[1])))
  }
  if (method === 'post' && url === '/api/edu/articles') {
    if (!b.title || !b.content) return fail('标题和正文必填')
    const a = { id: ++state.seq.edu, title: b.title, category: b.category || '造口护理', content: b.content, videoUrl: b.videoUrl || null, source: b.source || '科室自制', status: 'DRAFT', pinned: false, authorId: (state.auth || {}).id || 1, publishedAt: null, createdAt: nowIso(), updatedAt: nowIso() }
    state.edu.unshift({ article: a, readCount: 0 })
    addLog('CREATE_EDU', '宣教:' + a.title); save()
    return ok(a)
  }
  if ((m = url.match(/^\/api\/edu\/articles\/(\d+)$/)) && method === 'put') {
    const row = state.edu.find(r => r.article.id === Number(m[1]))
    if (!row) return fail('文章不存在', 404)
    Object.assign(row.article, { title: b.title ?? row.article.title, category: b.category ?? row.article.category, content: b.content ?? row.article.content, videoUrl: b.videoUrl ?? row.article.videoUrl, source: b.source ?? row.article.source, updatedAt: nowIso() })
    addLog('UPDATE_EDU', '宣教:' + row.article.title); save()
    return ok(row.article)
  }
  if ((m = url.match(/^\/api\/edu\/articles\/(\d+)\/(publish|offline|pin)$/)) && method === 'post') {
    const row = state.edu.find(r => r.article.id === Number(m[1]))
    if (!row) return fail('文章不存在', 404)
    const act = m[2]
    if (act === 'publish') { row.article.status = 'PUBLISHED'; row.article.publishedAt = nowIso() }
    if (act === 'offline') row.article.status = 'OFFLINE'
    if (act === 'pin') state.edu.forEach(r => { r.article.pinned = r.article.id === row.article.id })
    addLog(act === 'publish' ? 'PUBLISH_EDU' : act === 'offline' ? 'OFFLINE_EDU' : 'PIN_EDU', '宣教:' + row.article.title); save()
    return ok(row.article)
  }
  if ((m = url.match(/^\/api\/edu\/articles\/(\d+)$/)) && method === 'delete') {
    const idx = state.edu.findIndex(r => r.article.id === Number(m[1]))
    if (idx < 0) return fail('文章不存在', 404)
    const title = state.edu[idx].article.title
    state.edu.splice(idx, 1)
    addLog('DELETE_EDU', '宣教:' + title); save()
    return ok(null)
  }
  if (method === 'get' && url === '/api/discharge-edu/todos') return ok(state.eduTodos)
  if ((m = url.match(/^\/api\/discharge-edu\/(\d+)\/finish$/)) && method === 'post') {
    const idx = state.eduTodos.findIndex(t => t.id === Number(m[1]))
    if (idx < 0) return fail('待办不存在', 404)
    const t = state.eduTodos.splice(idx, 1)[0]
    addLog('FINISH_RECHECK', '出院宣教复评:' + patientName(t.patientId)); save()
    return ok(null)
  }

  // ===== AI 知识库与配置 =====
  if (method === 'get' && url === '/api/ai/config') return ok(aiConfigView())
  if (method === 'put' && url === '/api/ai/config') {
    const c = state.aiConfig
    if (b.promptTemplate !== undefined) c.promptTemplate = b.promptTemplate
    if (b.emergencyWords !== undefined) c.emergencyWords = b.emergencyWords
    if (b.mockEnabled !== undefined) c.mockEnabled = !!b.mockEnabled
    if (b.model !== undefined) c.model = b.model
    if (b.apiKey) c.apiKeySet = true
    addLog('UPDATE_AI_CONFIG', 'AI 配置'); save()
    return ok(aiConfigView())
  }
  if (method === 'get' && url === '/api/ai/knowledge') return ok(state.knowledge)
  if (method === 'post' && url === '/api/ai/knowledge') {
    if (!b.title || !b.content || !b.source) return fail('标题、正文、来源必填')
    const k = { id: ++state.seq.knowledge, title: b.title, content: b.content, source: b.source, status: b.status || 'PUBLISHED', updatedAt: nowIso(), createdAt: nowIso() }
    state.knowledge.unshift(k)
    addLog('CREATE_KNOWLEDGE', '知识:' + k.title); save()
    return ok(k)
  }
  if ((m = url.match(/^\/api\/ai\/knowledge\/(\d+)$/)) && method === 'put') {
    const k = state.knowledge.find(x => x.id === Number(m[1]))
    if (!k) return fail('知识不存在', 404)
    Object.assign(k, { title: b.title ?? k.title, content: b.content ?? k.content, source: b.source ?? k.source, status: b.status ?? k.status, updatedAt: nowIso() })
    addLog('UPDATE_KNOWLEDGE', '知识:' + k.title); save()
    return ok(k)
  }
  if ((m = url.match(/^\/api\/ai\/knowledge\/(\d+)$/)) && method === 'delete') {
    const idx = state.knowledge.findIndex(x => x.id === Number(m[1]))
    if (idx < 0) return fail('知识不存在', 404)
    const title = state.knowledge[idx].title
    state.knowledge.splice(idx, 1)
    addLog('DELETE_KNOWLEDGE', '知识:' + title); save()
    return ok(null)
  }
  if (method === 'get' && url === '/api/ai/qa-records') {
    let list = state.qaRecords
    if (p.from) list = list.filter(r => String(r.createdAt).slice(0, 10) >= p.from)
    if (p.to) list = list.filter(r => String(r.createdAt).slice(0, 10) <= p.to)
    if (p.type === 'emergency') list = list.filter(r => r.emergencyHit)
    if (p.type === 'transferred') list = list.filter(r => r.transferred)
    return ok(list)
  }

  // ===== 公益活动 =====
  if (method === 'get' && url === '/api/activities') {
    return ok(state.activities.map(r => ({ activity: r.activity, signedCount: (state.signups[r.activity.id] || []).length, remaining: Math.max(0, r.activity.quota - (state.signups[r.activity.id] || []).length) })))
  }
  if (method === 'post' && url === '/api/activities') {
    if (!b.title || !b.startTime || !b.location) return fail('标题、时间、地点必填')
    const a = { id: ++state.seq.activity, title: b.title, startTime: b.startTime, location: b.location, quota: Number(b.quota) || 20, description: b.description || '', result: b.result || '', status: 'OPEN', listed: true, createdBy: (state.auth || {}).id || 1, createdAt: nowIso() }
    state.activities.unshift({ activity: a, signedCount: 0, remaining: a.quota })
    state.signups[a.id] = []
    addLog('CREATE_ACTIVITY', '活动:' + a.title); save()
    return ok(a)
  }
  if ((m = url.match(/^\/api\/activities\/(\d+)$/)) && method === 'put') {
    const row = state.activities.find(r => r.activity.id === Number(m[1]))
    if (!row) return fail('活动不存在', 404)
    Object.assign(row.activity, { title: b.title ?? row.activity.title, startTime: b.startTime ?? row.activity.startTime, location: b.location ?? row.activity.location, quota: Number(b.quota) || row.activity.quota, description: b.description ?? row.activity.description, result: b.result !== undefined ? b.result : row.activity.result })
    addLog('UPDATE_ACTIVITY', '活动:' + row.activity.title); save()
    return ok(row.activity)
  }
  if ((m = url.match(/^\/api\/activities\/(\d+)\/(online|offline)$/)) && method === 'post') {
    const row = state.activities.find(r => r.activity.id === Number(m[1]))
    if (!row) return fail('活动不存在', 404)
    row.activity.listed = m[2] === 'online'
    addLog(m[2] === 'online' ? 'ONLINE_ACTIVITY' : 'OFFLINE_ACTIVITY', '活动:' + row.activity.title); save()
    return ok(row.activity)
  }
  if ((m = url.match(/^\/api\/activities\/(\d+)\/signups$/)) && method === 'get') {
    return ok(state.signups[Number(m[1])] || [])
  }
  if ((m = url.match(/^\/api\/activities\/(\d+)\/export$/)) && method === 'get') {
    const row = state.activities.find(r => r.activity.id === Number(m[1]))
    if (!row) return fail('活动不存在', 404)
    const list = state.signups[row.activity.id] || []
    const lines = ['姓名,手机号,报名时间', ...list.map(s => `${s.name},${s.phoneMasked},${minute(s.createdAt)}`)]
    addLog('EXPORT_ACTIVITY', '活动报名:' + row.activity.title); save()
    return ok({ content: '\uFEFF' + lines.join('\r\n') + '\r\n', filename: `活动报名-${row.activity.title}.csv`, count: list.length })
  }

  // ===== 满意度问卷 =====
  if (method === 'get' && url === '/api/survey/questions') return ok(state.surveyQuestions)
  if (method === 'put' && url === '/api/survey/questions') {
    const list = Array.isArray(b) ? b : []
    let qid = state.surveyQuestions.reduce((mx, q) => Math.max(mx, q.id), 100)
    let oid = state.surveyQuestions.reduce((mx, q) => Math.max(mx, ...(q.options || []).map(o => o.id || 0)), 400)
    state.surveyQuestions = list.map((q, i) => {
      const id = q.id || ++qid
      return {
        id, seq: i + 1, title: q.title, type: q.type || 'SINGLE', enabled: q.enabled !== false,
        options: (q.options || []).map((o, j) => ({ id: (o.id || ++oid), questionId: id, seq: j + 1, label: o.label, score: Number(o.score) || 0 }))
      }
    })
    addLog('UPDATE_SURVEY_QUESTIONS', '满意度问卷题目'); save()
    return ok(state.surveyQuestions)
  }
  if (method === 'get' && url === '/api/survey/patients') {
    return ok(state.surveyPatients.map(r => {
      const done = state.fupTodo.filter(x => x.patientId === r.patientId && x.status === 'DONE').map(x => x.timepoint)
      if (!done.includes('D180') && r.d180Done) done.push('D180')
      return { ...r, doneTimepoints: [...new Set(done)], pushes: r.pushes || (r.push ? [r.push] : []) }
    }))
  }
  if (method === 'get' && url === '/api/survey/stages') return ok({ stages: state.surveyStages || [], autoPush: !!state.surveyAutoPush })
  if (method === 'put' && url === '/api/survey/stages') {
    const list = Array.isArray(b.stages) ? b.stages : []
    for (const row of list) {
      const st = (state.surveyStages || []).find(s => s.code === row.code)
      if (!st) return fail('问卷阶段不存在：' + row.code)
      if (row.title !== undefined) st.title = row.title
      if (row.enabled !== undefined) st.enabled = !!row.enabled
    }
    addLog('UPDATE_SURVEY_STAGES', '满意度问卷阶段'); save()
    return ok(state.surveyStages)
  }
  if (method === 'post' && url === '/api/survey/auto-push') {
    state.surveyAutoPush = !!b.enabled
    addLog('UPDATE_SURVEY_AUTO_PUSH', '满意度问卷', '随访后自动推送=' + (state.surveyAutoPush ? '开启' : '关闭')); save()
    return ok({ autoPush: state.surveyAutoPush })
  }
  if (method === 'post' && url === '/api/survey/push') {
    const row = state.surveyPatients.find(r => r.patientId === Number(b.patientId))
    if (!row) return fail('患者不存在', 404)
    row.pushes = row.pushes || (row.push ? [row.push] : [])
    const stage = b.stage || null
    if (!stage) {
      if (!row.d180Done) return fail('患者尚未完成 D180 随访，暂不可推送满意度问卷')
      if (row.push) return fail('该患者已推送过满意度问卷')
    } else {
      const st = (state.surveyStages || []).find(s => s.code === stage)
      if (!st) return fail('问卷阶段不存在：' + stage)
      if (!st.enabled) return fail('该阶段问卷已关闭，不可推送')
      const done = state.fupTodo.filter(x => x.patientId === row.patientId && x.status === 'DONE').map(x => x.timepoint)
      if (!done.includes(stage)) return fail('未到推送时点：' + st.title + '（' + stage + '）随访尚未完成，不可推送该阶段问卷')
      const same = row.pushes.filter(x => x.stage === stage)
      if (same.length) return fail(same.some(x => x.status === 'SUBMITTED') ? '该患者已提交该阶段问卷' : '已向该患者推送该阶段问卷，无需重复推送')
    }
    const push = { id: ++state.seq.surveyPush, patientId: row.patientId, stage, status: 'PENDING', reminded: false, pushedAt: nowIso(), remindedAt: null, submittedAt: null, answers: null, autoPushed: !!b.auto }
    row.pushes.push(push); row.push = push
    addLog('PUSH_SURVEY', '满意度问卷:' + row.patientName + (stage ? '（' + stage + '）' : '')); save()
    return ok(push)
  }
  if ((m = url.match(/^\/api\/survey\/push\/(\d+)\/remind$/)) && method === 'post') {
    const row = state.surveyPatients.find(r => r.push && r.push.id === Number(m[1]))
    if (!row) return fail('推送记录不存在', 404)
    if (row.push.status === 'SUBMITTED') return fail('患者已提交，无需提醒')
    if (row.push.reminded) return fail('已提醒过，不可重复提醒')
    row.push.reminded = true; row.push.remindedAt = nowIso()
    addLog('REMIND_SURVEY', '满意度问卷:' + row.patientName); save()
    return ok(row.push)
  }
  if (method === 'get' && url === '/api/survey/summary') {
    // 按已提交问卷实时统计，兼容历史作答（questionId 变更时按题干匹配）
    const fromTs = p.from ? new Date(p.from + 'T00:00:00').getTime() : null
    const toTs = p.to ? new Date(p.to + 'T23:59:59').getTime() : null
    const parseAns = a => {
      if (Array.isArray(a)) return a
      try { const v = JSON.parse(a || '[]'); return Array.isArray(v) ? v : [] } catch (e) { return [] }
    }
    const submitted = []
    for (const row of state.surveyPatients || []) {
      for (const push of (row.pushes || (row.push ? [row.push] : []))) {
        if (push.status !== 'SUBMITTED' || !push.submittedAt) continue
        const ts = new Date(push.submittedAt).getTime()
        if (fromTs != null && ts < fromTs) continue
        if (toTs != null && ts > toTs) continue
        submitted.push(push)
      }
    }
    const matchQ = (q, a) => String(q.id) === String(a.questionId) || (a.title && q.title && String(a.title).trim() === String(q.title).trim())
    const suggestions = []
    const questions = (state.surveyQuestions || []).map(q => {
      if (q.type === 'SINGLE') {
        const dist = {}
        for (const o of (q.options || [])) dist[o.label] = 0
        let sum = 0, cnt = 0
        for (const push of submitted) for (const a of parseAns(push.answers)) {
          if (matchQ(q, a) && a.score != null) {
            sum += Number(a.score); cnt++
            const label = a.label == null ? '' : String(a.label)
            dist[label] = (dist[label] || 0) + 1
          }
        }
        return { ...q, avgScore: cnt ? Math.round(sum / cnt * 100) / 100 : null, answeredCount: cnt, distribution: dist }
      }
      let n = 0
      for (const push of submitted) for (const a of parseAns(push.answers)) {
        if (!matchQ(q, a)) continue
        const text = a.text == null ? '' : String(a.text).trim()
        if (text) { n++; suggestions.push({ content: text, submittedAt: push.submittedAt }) }
      }
      return { ...q, suggestionCount: n }
    })
    const stageScore = ps => {
      const sc = []
      ps.forEach(x => parseAns(x.answers).forEach(a => { if (a.score != null) sc.push(Number(a.score)) }))
      return sc.length ? Math.round(sc.reduce((s, v) => s + v, 0) / sc.length * 100) / 100 : null
    }
    const stageStats = (state.surveyStages || []).map(st => {
      const ps = submitted.filter(x => x.stage === st.code)
      return { code: st.code, title: st.title, submittedCount: ps.length, avgScore: stageScore(ps) }
    })
    const unstaged = submitted.filter(x => !x.stage || !String(x.stage).trim())
    if (unstaged.length) stageStats.push({ code: null, title: '末期总评（未分阶段）', submittedCount: unstaged.length, avgScore: stageScore(unstaged) })
    return ok({
      submittedCount: submitted.length, from: p.from || null, to: p.to || null,
      questions, suggestions, stageStats, stages: state.surveyStages || [], autoPush: !!state.surveyAutoPush
    })
  }

  // ===== 患者管理 =====
  if (method === 'get' && url === '/api/patients') {
    let list = state.patients
    if (p.keyword) { const kw = String(p.keyword); list = list.filter(x => (x.name || '').includes(kw) || (x.inpatientNo || '').includes(kw) || (x.phone || '').includes(kw)) }
    return ok(list)
  }
  if (method === 'post' && url === '/api/patients') {
    if (!b.name || !b.inpatientNo) return fail('姓名、住院号必填')
    if (state.patients.some(x => x.inpatientNo === b.inpatientNo)) return fail('住院号已存在')
    const id = ++state.seq.patient + 10
    const pt = { id, name: b.name, gender: b.gender || 'M', age: Number(b.age) || 60, phone: b.phone || '', inpatientNo: b.inpatientNo, deptId: (state.auth || {}).deptId || 1, doctorId: null, address: b.address || null, familyName: b.familyName || null, familyRelation: b.familyRelation || null, familyPhone: b.familyPhone || null, status: 'ACTIVE', deptName: deptName((state.auth || {}).deptId || 1), doctorName: null, bound: false }
    state.patients.push(pt)
    state.patientDetails[id] = { ...pt, surgery: null, plans: [], bindings: [] }
    if (!state.surveyPatients.some(r => r.patientId === id)) state.surveyPatients.push({ patientId: id, patientName: pt.name, inpatientNo: pt.inpatientNo, d180Done: false, push: null })
    addLog('CREATE_PATIENT', '患者:' + pt.name); save()
    return ok(pt)
  }
  if ((m = url.match(/^\/api\/patients\/(\d+)$/)) && method === 'get') {
    const d = patientDetailOf(Number(m[1]))
    if (!d) return fail('患者不存在', 404)
    return ok(d)
  }
  if ((m = url.match(/^\/api\/patients\/(\d+)$/)) && method === 'put') {
    const id = Number(m[1])
    const d = patientDetailOf(id)
    const pt = state.patients.find(x => x.id === id)
    if (!d || !pt) return fail('患者不存在', 404)
    const fields = ['name', 'gender', 'age', 'phone', 'inpatientNo', 'address', 'familyName', 'familyRelation', 'familyPhone']
    fields.forEach(k => {
      if (b[k] === undefined) return
      if (k === 'phone' && pt.bound && b.phone !== pt.phone) return
      d[k] = k === 'age' ? Number(b[k]) || d[k] : (b[k] || null)
      pt[k] = d[k]
    })
    addLog('UPDATE_PATIENT', '患者:' + pt.name); save()
    return ok(d)
  }
  if ((m = url.match(/^\/api\/patients\/(\d+)\/surgery$/)) && method === 'put') {
    const id = Number(m[1])
    const d = patientDetailOf(id)
    if (!d) return fail('患者不存在', 404)
    d.surgery = { id: (d.surgery && d.surgery.id) || id, patientId: id, inpatientNo: d.inpatientNo, name: d.name, age: d.age, gender: d.gender, phone: d.phone, ...(d.surgery || {}), ...b }
    addLog('UPDATE_SURGERY', '手术信息:' + d.name); save()
    return ok(d.surgery)
  }
  if ((m = url.match(/^\/api\/patients\/(\d+)\/plans\/generate$/)) && method === 'post') {
    const id = Number(m[1])
    const d = patientDetailOf(id)
    if (!d) return fail('患者不存在', 404)
    if (d.plans && d.plans.length) return fail('该患者已生成随访计划')
    const base = (d.surgery && d.surgery.dischargeDate) || day(new Date())
    const offsets = { D0: 0, D7: 7, D30: 30, D90: 90, D180: 180 }
    let pid = 1000 + id * 10
    d.plans = Object.keys(offsets).map(tp => {
      const dt = new Date(base); dt.setDate(dt.getDate() + offsets[tp])
      const plan = { id: ++pid, patientId: id, timepoint: tp, planDate: day(dt), originalPlanDate: day(dt), status: 'PENDING', mode: tp === 'D0' ? 'CLINIC' : 'PHONE', scaleId: null, adjustReason: null, readAt: null, remindedAt: null, completedAt: null, actualDate: null, lateReason: null, makeup: null, createdAt: nowIso() }
      const sc = scaleByTimepoint(tp)
      state.fupTodo.push({ planId: plan.id, patientId: id, patientName: d.name, inpatientNo: d.inpatientNo, timepoint: tp, planDate: plan.planDate, mode: plan.mode, status: 'PENDING', unread: false, group: 'UPCOMING', reminded: false, createdAt: plan.createdAt, scaleId: sc ? sc.scale.id : null })
      return plan
    })
    addLog('GENERATE_PLANS', '随访计划:' + d.name); save()
    return ok(d.plans)
  }
  if ((m = url.match(/^\/api\/patients\/(\d+)\/rebind$/)) && method === 'post') {
    const id = Number(m[1])
    const d = patientDetailOf(id)
    const pt = state.patients.find(x => x.id === id)
    if (!d || !pt) return fail('患者不存在', 404)
    if (!b.newDoctorId) return fail('请选择目标医护')
    const doc = state.users.find(u => u.id === Number(b.newDoctorId))
    if (!doc) return fail('目标医护不存在', 404)
    d.bindings = Array.isArray(d.bindings) ? d.bindings : []
    d.bindings.forEach(x => { if (x.status === 'ACTIVE') { x.status = 'RELEASED'; x.releasedAt = nowIso(); x.releaseReason = b.reason || '改绑' } })
    d.bindings.push({ id: Date.now(), patientId: id, doctorId: doc.id, status: 'ACTIVE', boundAt: nowIso(), releasedAt: null, releaseReason: null })
    d.doctorId = doc.id; d.doctorName = doc.realName; pt.doctorId = doc.id; pt.doctorName = doc.realName
    addLog('REBIND_PATIENT', `患者:${pt.name} → ${doc.realName}`); save()
    return ok(d)
  }
  if ((m = url.match(/^\/api\/patients\/(\d+)\/assessments$/))) {
    const id = Number(m[1])
    if (method === 'get') return ok(state.assessments[id] || [])
    if (method === 'post') {
      const d = patientDetailOf(id)
      if (!d) return fail('患者不存在', 404)
      const rec = { id: ++state.seq.assessment, patientId: id, assessorId: (state.auth || {}).id || 1, assessorName: (state.auth || {}).realName || '王主任', dimLocal: b.dimLocal || '', dimSelfCare: b.dimSelfCare || '', dimKnowledge: b.dimKnowledge || '', dimPsycho: b.dimPsycho || '', independentChange: !!b.independentChange, conclusion: b.conclusion || 'ELIGIBLE', deferReason: b.deferReason || null, recheckDate: b.recheckDate || null, createdAt: nowIso() }
      state.assessments[id] = state.assessments[id] || []
      state.assessments[id].unshift(rec)
      addLog('CREATE_ASSESSMENT', '出院前评估:' + d.name); save()
      return ok(rec)
    }
  }
  if ((m = url.match(/^\/api\/patients\/(\d+)\/discharge-edu$/))) {
    const id = Number(m[1])
    if (method === 'get') return ok(state.dischargeEdu[id] || [])
    if (method === 'post') {
      const d = patientDetailOf(id)
      if (!d) return fail('患者不存在', 404)
      const rec = { id: ++state.seq.dischargeEdu, patientId: id, content: b.content || '', mode: b.mode || '口头', educatorId: (state.auth || {}).id || 1, educatorName: (state.auth || {}).realName || '王主任', taughtAt: nowIso(), retellResult: b.retellResult || 'MASTERED', recheckPlan: b.recheckPlan || '', recheckDate: b.recheckDate || null, recheckDone: false, createdAt: nowIso() }
      state.dischargeEdu[id] = state.dischargeEdu[id] || []
      state.dischargeEdu[id].unshift(rec)
      if (rec.retellResult === 'RETEACH') state.eduTodos.unshift({ id: Date.now(), patientId: id, content: rec.content, mode: rec.mode, retellResult: rec.retellResult, recheckPlan: rec.recheckPlan, recheckDate: rec.recheckDate, recheckDone: false })
      addLog('CREATE_DISCHARGE_EDU', '出院宣教:' + d.name); save()
      return ok(rec)
    }
  }

  // ===== 报告 =====
  if ((m = url.match(/^\/api\/reports\/patient\/(\d+)$/)) && method === 'get') {
    const id = Number(m[1])
    if (state.reports[id]) return ok(state.reports[id])
    if (!state.patients.some(x => x.id === id)) return fail('患者不存在', 404)
    return ok(genericReport(id))
  }

  // ===== 医护端工作台 =====
  if (method === 'get' && url === '/api/dashboard/summary') {
    const count = g => state.fupTodo.filter(x => x.group === g).length
    return ok({ TODAY: count('TODAY'), TOMORROW: count('TOMORROW'), OVERDUE: count('OVERDUE'), RISK: count('RISK'), DONE: count('DONE'), pendingTickets: state.tickets.filter(r => r.ticket.status !== 'REPLIED').length, list: state.fupTodo })
  }
  if (method === 'get' && url === '/api/dashboard/stats') {
    return ok(state.stats)
  }

  // ===== 扫码绑定（仅医护端入口，离线演示给出口径提示） =====
  if (method === 'get' && url === '/api/bind/preview') return fail('离线演示版不支持扫码绑定，请在联机版本中由医护确认绑定码')
  if (method === 'post' && url === '/api/bind/confirm') return fail('离线演示版不支持扫码绑定')

  return { __status: 404, code: 404, message: `离线演示版未实现接口：${method.toUpperCase()} ${url}` }
}

function aiConfigView() {
  const c = { ...state.aiConfig }
  c.publishedKnowledgeCount = state.knowledge.filter(k => k.status === 'PUBLISHED').length
  c.knowledgeEnough = c.publishedKnowledgeCount >= 1
  c.warning = c.knowledgeEnough ? null : '已发布知识不足 1 条，问答无法给出依据'
  return c
}
