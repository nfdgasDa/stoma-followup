// 模块十 survey-report 验收脚本
import { call, check, done, login, sql } from './lib.mjs'

const pad = n => String(n).padStart(2, '0')
const fmt = d => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`
const base = new Date(); base.setHours(0, 0, 0, 0)
const addDays = n => fmt(new Date(Date.UTC(base.getFullYear(), base.getMonth(), base.getDate() + n)))
const P = { name: '模块十验收患者', phone: '13977770001', inpatientNo: 'M10ZY0001' }
let pid = null, userId = null, pushId = null

try {
  let r = await login('admin', '123456')
  const adminToken = r.json.data.token
  r = await login('doctor1', '123456')
  const docToken = r.json.data.token
  r = await login('13800003333', '123456')
  const otherPat = r.json.data.token

  // ===== 题目管理 =====
  r = await call('GET', '/api/survey/questions', { token: adminToken })
  const origQs = r.json?.data || []
  check('满意度问卷为 5 道单选 + 1 条建议', origQs.length === 6 && origQs.filter(q => q.type === 'SINGLE').length === 5, JSON.stringify(origQs.map(q => q.type)))

  r = await call('PUT', '/api/survey/questions', { token: adminToken, body: [{ title: '只有建议题', type: 'TEXT', enabled: true, options: [] }] })
  check('无单选题的问卷被拒绝', r.status === 400 && /至少需要 1 道单选题/.test(r.json?.message || ''), JSON.stringify(r.json))
  r = await call('PUT', '/api/survey/questions', { token: adminToken, body: [] })
  check('空问卷被拒绝', r.status === 400 && /至少需要 1 道题目/.test(r.json?.message || ''), JSON.stringify(r.json))
  r = await call('PUT', '/api/survey/questions', { token: docToken, body: origQs })
  check('非科室负责人不可保存问卷题目（403）', r.status === 403, JSON.stringify(r.json))

  // 同结构回存（整体覆盖，保持题目文案不变）
  const payload = origQs.map(q => ({ title: q.title, type: q.type, enabled: q.enabled, options: (q.options || []).map(o => ({ label: o.label, score: o.score })) }))
  r = await call('PUT', '/api/survey/questions', { token: adminToken, body: payload })
  check('按 6 题结构保存问卷成功', r.json?.code === 0, JSON.stringify(r.json))
  r = await call('GET', '/api/survey/questions', { token: adminToken })
  const qs = r.json?.data || []
  check('保存后回显与原题一致', qs.length === 6 && qs[0].title === origQs[0].title && qs[0].options.length === origQs[0].options.length, JSON.stringify(qs.map(q => q.title)))

  // ===== 准备患者：建档、绑定、生成计划 =====
  r = await call('POST', '/api/patients', { token: docToken, body: { name: P.name, gender: 'M', age: 63, phone: P.phone, inpatientNo: P.inpatientNo } })
  pid = r.json.data.id
  r = await call('PUT', `/api/patients/${pid}/surgery`, { token: docToken, body: { inpatientNo: P.inpatientNo, name: P.name, surgeryDate: addDays(0), dischargeDate: addDays(0), stomaType: 'ILEOSTOMY' } })
  r = await call('POST', `/api/patients/${pid}/plans/generate`, { token: docToken })
  const plans = r.json.data
  const d180 = plans.find(p => p.timepoint === 'D180')

  // ===== 推送限制 =====
  r = await call('POST', '/api/survey/push', { token: docToken, body: { patientId: pid } })
  check('D180 未完成不可推送问卷', r.status === 400 && r.json?.message === '未到推送时点：第 6 个月（D180）随访尚未完成，不可推送满意度问卷', JSON.stringify(r.json))

  r = await call('GET', `/api/followups/${d180.id}`, { token: docToken })
  const answers = r.json.data.questions.map(q => ({ questionId: q.id, score: q.maxScore }))
  r = await call('POST', `/api/followups/${d180.id}/record`, { token: docToken, body: { answers, advice: '康复良好' } })
  check('准备 D180 随访完成', r.json?.code === 0 && r.json?.data?.level === '良好', JSON.stringify(r.json?.data && { lv: r.json.data.level }))

  // ===== 推送与提醒 =====
  r = await call('POST', '/api/survey/push', { token: docToken, body: { patientId: pid } })
  pushId = r.json?.data?.id
  check('D180 完成后推送问卷成功', r.json?.data?.status === 'PUSHED' && r.json?.data?.reminded === false, JSON.stringify(r.json?.data))
  r = await call('POST', '/api/survey/push', { token: docToken, body: { patientId: pid } })
  check('未提交前不可重复推送', r.status === 400 && r.json?.message === '已向该患者推送问卷，无需重复推送', JSON.stringify(r.json))

  r = await call('POST', `/api/survey/push/${pushId}/remind`, { token: docToken })
  check('提醒 1 次成功', r.json?.data?.reminded === true, JSON.stringify(r.json?.data))
  r = await call('POST', `/api/survey/push/${pushId}/remind`, { token: docToken })
  check('再次提醒被拒绝', r.status === 400 && r.json?.message === '已提醒过 1 次，不可再次提醒', JSON.stringify(r.json))

  // ===== 患者绑定与提交 =====
  r = await call('POST', '/api/patient/bind-code', { body: { phone: P.phone, inpatientNo: P.inpatientNo } })
  r = await call('POST', '/api/bind/confirm', { token: docToken, body: { code: r.json.data.code } })
  userId = r.json.data.userId
  r = await login(P.phone, '123456')
  const patToken = r.json.data.token

  r = await call('GET', '/api/patient/survey', { token: patToken })
  check('患者端可获取本人问卷', r.json?.code === 0, JSON.stringify(r.json?.data && Object.keys(r.json.data)))

  const singles = qs.filter(q => q.type === 'SINGLE'), textQ = qs.find(q => q.type !== 'SINGLE')
  r = await call('POST', `/api/patient/survey/${pushId}/submit`, { token: patToken, body: { answers: [{ questionId: singles[0].id, optionId: singles[0].options[0].id }] } })
  check('未答完必答题被拒绝', r.status === 400 && /请完成第/.test(r.json?.message || ''), JSON.stringify(r.json))

  r = await call('POST', `/api/patient/survey/${pushId}/submit`, { token: otherPat, body: { answers: [] } })
  check('非本人不可提交问卷（403）', r.status === 403, JSON.stringify(r.json))

  const full = singles.map((q, i) => ({ questionId: q.id, optionId: q.options[i % 2 === 0 ? 0 : 1].id }))
  full.push({ questionId: textQ.id, text: '验收建议：希望增加线上复诊提醒' })
  r = await call('POST', `/api/patient/survey/${pushId}/submit`, { token: patToken, body: { answers: full } })
  check('患者提交问卷成功并记录提交时间', r.json?.data?.status === 'SUBMITTED' && !!r.json?.data?.submittedAt, JSON.stringify(r.json?.data && { st: r.json.data.status }))
  r = await call('POST', `/api/patient/survey/${pushId}/submit`, { token: patToken, body: { answers: full } })
  check('提交后不可修改', r.status === 400 && r.json?.message === '问卷已提交，不可修改', JSON.stringify(r.json))

  // ===== 评价汇总 =====
  r = await call('GET', '/api/survey/summary', { token: docToken })
  check('非科室负责人不可查看评价汇总（403）', r.status === 403, JSON.stringify(r.json))
  r = await call('GET', `/api/survey/summary?from=${addDays(-1)}&to=${addDays(1)}`, { token: adminToken })
  const sum = r.json?.data
  const q1 = (sum?.questions || [])[0]
  check('评价汇总包含提交份数、逐题均分与分布', sum?.submittedCount >= 1 && sum?.questions?.length === 6 && typeof q1?.avgScore === 'number' && Object.keys(q1?.distribution || {}).length >= 2, JSON.stringify({ cnt: sum?.submittedCount, qn: sum?.questions?.length, avg: q1?.avgScore, dist: q1?.distribution }))
  check('评价汇总包含建议清单', (sum?.suggestions || []).some(s => s.content === '验收建议：希望增加线上复诊提醒'), JSON.stringify(sum?.suggestions))
  r = await call('GET', '/api/survey/summary?from=2020-01-01&to=2020-01-02', { token: adminToken })
  check('无提交时均分为 null', r.json?.data?.submittedCount === 0 && r.json?.data?.questions?.[0]?.avgScore === null, JSON.stringify(r.json?.data && { c: r.json.data.submittedCount, a: r.json.data.questions?.[0]?.avgScore }))

  // ===== 康复报告 =====
  r = await call('GET', `/api/reports/patient/${pid}`, { token: docToken })
  let rep = r.json?.data
  check('主管医护查看报告并包含免责声明与汇总', rep?.patientId === pid && /不构成医学诊断/.test(rep?.disclaimer || '') && rep?.followup && rep?.scale, JSON.stringify(rep && Object.keys(rep)))
  check('有数据时随访、量表与满意度不标数据不足', rep?.followup?.insufficient === false && rep?.scale?.insufficient === false && rep?.satisfaction?.insufficient === false, JSON.stringify({ fu: rep?.followup?.insufficient, sc: rep?.scale?.insufficient, sa: rep?.satisfaction?.insufficient }))

  // 无任何随访数据的患者：报告标注“数据不足”
  r = await call('POST', '/api/patients', { token: docToken, body: { name: '模块十验收空患者', gender: 'F', age: 55, phone: '13977770002', inpatientNo: 'M10ZY0002' } })
  const emptyPid = r.json.data.id
  r = await call('GET', `/api/reports/patient/${emptyPid}`, { token: adminToken })
  check('缺少数据时报告标注“数据不足”', r.json?.data?.followup?.insufficient === true && /数据不足/.test(r.json?.data?.followup?.note || '') && /数据不足/.test(r.json?.data?.scale?.note || '') && /数据不足/.test(r.json?.data?.satisfaction?.note || ''), JSON.stringify(r.json?.data && { f: r.json.data.followup, s: r.json.data.scale, a: r.json.data.satisfaction }))
  sql(`delete from pat_patient where id = ${emptyPid}`)
  sql(`delete from sys_operation_log where target like '%模块十验收空患者%'`)

  r = await call('GET', '/api/patient/reports', { token: patToken })
  check('患者查看本人报告', r.json?.data?.patientId === pid && /不构成医学诊断/.test(r.json?.data?.disclaimer || ''), JSON.stringify(r.json?.data && Object.keys(r.json.data)))

  r = await call('GET', `/api/reports/patient/${pid}`, { token: otherPat })
  check('非本人患者不可查看报告（403）', r.status === 403, JSON.stringify(r.json))
  r = await call('GET', `/api/reports/patient/${pid}`, { token: adminToken })
  check('科室负责人可查看全科报告', r.json?.code === 0 && r.json?.data?.patientId === pid, JSON.stringify(r.json?.data && Object.keys(r.json.data)))
} finally {
  if (pid) {
    sql(`delete from sv_push where patient_id = ${pid}`)
    for (const t of ['fu_warning', 'fu_record', 'fu_plan', 'med_surgery_info', 'pat_binding', 'pat_bind_code']) sql(`delete from ${t} where patient_id = ${pid}`)
    sql(`delete from pat_patient where id = ${pid}`)
    if (userId) sql(`delete from sys_user where id = ${userId}`)
    sql(`delete from sys_operation_log where target like '%模块十验收患者%' or target like '%计划:%' or target like '%满意度问卷%'`)
  }
}
done()
