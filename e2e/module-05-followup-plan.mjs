// 模块五 followup-plan 验收脚本
import { call, check, done, login, sql } from './lib.mjs'

const pad = n => String(n).padStart(2, '0')
const fmt = d => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`
const base = new Date(); base.setHours(0, 0, 0, 0)
const addDays = n => fmt(new Date(Date.UTC(base.getFullYear(), base.getMonth(), base.getDate() + n)))
const TODAY = addDays(0), TOMORROW = addDays(1)
const INPATIENT = 'M05ZY0001'
let patientId = null

try {
  let r = await login('doctor1', '123456')
  const docToken = r.json.data.token

  r = await call('POST', '/api/patients', { token: docToken, body: { name: '模块五验收患者', gender: 'M', age: 64, phone: '13944440001', inpatientNo: INPATIENT } })
  patientId = r.json.data.id
  r = await call('PUT', `/api/patients/${patientId}/surgery`, { token: docToken, body: { inpatientNo: INPATIENT, name: '模块五验收患者', surgeryDate: addDays(-2), dischargeDate: TODAY, stomaType: 'ILEOSTOMY' } })
  check('准备手术信息（出院日=今天）', r.json?.code === 0, JSON.stringify(r.json))

  // 1. 生成
  r = await call('POST', `/api/patients/${patientId}/plans/generate`, { token: docToken })
  const plans = r.json?.data || []
  check('生成 5 条待随访计划', plans.length === 5 && plans.every(p => p.status === 'PENDING'), JSON.stringify(plans))
  check('计划日为出院日+0/7/30/90/180', plans.map(p => p.timepoint).join(',') === 'D0,D7,D30,D90,D180' && plans.map(p => p.planDate).join(',') === [0, 7, 30, 90, 180].map(addDays).join(','), plans.map(p => p.planDate).join(','))
  check('默认方式为门诊/网络/电话/电话/电话', plans.map(p => p.mode).join(',') === 'CLINIC,ONLINE,PHONE,PHONE,PHONE', plans.map(p => p.mode).join(','))
  check('每个时点均绑定默认量表', plans.every(p => p.scaleId != null), JSON.stringify(plans.map(p => p.scaleId)))
  check('原计划日=计划日', plans.every(p => p.originalPlanDate === p.planDate))
  const d0 = plans[0], d7 = plans[1]

  r = await call('POST', `/api/patients/${patientId}/plans/generate`, { token: docToken })
  check('重复生成被拒绝', r.status === 400 && r.json?.message === '已生成随访计划，无需重复生成', JSON.stringify(r.json))

  r = await call('GET', `/api/patients/${patientId}/plans`, { token: docToken })
  check('患者计划列表返回 5 条', r.json?.data?.length === 5, JSON.stringify(r.json?.data?.length))

  // 2. 分组与未读
  r = await call('GET', `/api/followups/todo?keyword=${INPATIENT}`, { token: docToken })
  let rows = r.json?.data || []
  check('待随访列表按计划日升序且今日在前', rows.length === 5 && rows[0].planId === d0.id && rows[1].planId === d7.id, JSON.stringify(rows.map(x => [x.timepoint, x.group, x.planDate])))
  check('今日到期计划归入 TODAY 且未读', rows[0].group === 'TODAY' && rows[0].unread === true && rows[0].mode === 'CLINIC', JSON.stringify(rows[0]))
  check('7 天后计划归入 UPCOMING 且不显示未读', rows[1].group === 'UPCOMING' && rows[1].unread === false, JSON.stringify(rows[1]))

  // 3. 调整
  r = await call('PUT', `/api/followups/${d7.id}/adjust`, { token: docToken, body: { planDate: TOMORROW } })
  check('调整原因缺失被拒绝', r.status === 400 && r.json?.message === '调整原因必填', JSON.stringify(r.json))

  r = await call('PUT', `/api/followups/${d7.id}/adjust`, { token: docToken, body: { planDate: TOMORROW, reason: '患者临时出院复查', mode: 'PHONE', scaleId: d7.scaleId } })
  check('调整成功并保留原计划日', r.json?.code === 0 && r.json?.data?.planDate === TOMORROW && r.json?.data?.originalPlanDate === addDays(7) && r.json?.data?.adjustReason === '患者临时出院复查' && r.json?.data?.mode === 'PHONE', JSON.stringify(r.json))

  r = await call('GET', `/api/followups/todo?keyword=${INPATIENT}`, { token: docToken })
  rows = r.json?.data || []
  check('调整为次日后归入 TOMORROW 且显示未读', rows[1].planId === d7.id && rows[1].group === 'TOMORROW' && rows[1].unread === true, JSON.stringify(rows[1]))

  r = await call('GET', `/api/followups/todo?keyword=${INPATIENT}&group=TOMORROW`, { token: docToken })
  check('按分组筛选返回次日到期的 1 条', r.json?.data?.length === 1 && r.json?.data?.[0]?.planId === d7.id, JSON.stringify(r.json?.data))

  // 4. 打开详情记录已读
  r = await call('GET', `/api/followups/${d0.id}`, { token: docToken })
  check('计划详情返回患者、量表与题目', r.json?.data?.patient?.id === patientId && r.json?.data?.scale && (r.json?.data?.questions || []).length > 0, JSON.stringify({ p: r.json?.data?.patient?.id, q: r.json?.data?.questions?.length }))
  check('打开详情即记录已读时间', !!r.json?.data?.plan?.readAt, JSON.stringify(r.json?.data?.plan?.readAt))

  r = await call('GET', `/api/followups/todo?keyword=${INPATIENT}`, { token: docToken })
  rows = r.json?.data || []
  check('已读后未读标记消失', rows[0].planId === d0.id && rows[0].unread === false, JSON.stringify(rows[0]))
} finally {
  if (patientId) {
    sql(`delete from fu_plan where patient_id = ${patientId}`)
    sql(`delete from med_surgery_info where patient_id = ${patientId}`)
    sql(`delete from pat_patient where id = ${patientId}`)
    sql(`delete from sys_operation_log where target like '%模块五验收患者%' or target like '%计划:%'`)
  }
}
done()
