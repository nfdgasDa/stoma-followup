// 模块六 followup-execution 验收脚本
import { call, check, done, login, sql } from './lib.mjs'

const pad = n => String(n).padStart(2, '0')
const fmt = d => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`
const base = new Date(); base.setHours(0, 0, 0, 0)
const addDays = n => fmt(new Date(Date.UTC(base.getFullYear(), base.getMonth(), base.getDate() + n)))
const TODAY = addDays(0)
const P1 = { name: '模块六验收甲', phone: '13955550001', inpatientNo: 'M06ZY0001' }
const P2 = { name: '模块六验收乙', phone: '13955550002', inpatientNo: 'M06ZY0002' }
const ids = { patients: [], users: [] }

async function setupPatient(token, info, dischargeOffset) {
  let r = await call('POST', '/api/patients', { token, body: { name: info.name, gender: 'M', age: 60, phone: info.phone, inpatientNo: info.inpatientNo } })
  const pid = r.json.data.id; ids.patients.push(pid)
  r = await call('PUT', `/api/patients/${pid}/surgery`, { token, body: { inpatientNo: info.inpatientNo, name: info.name, surgeryDate: addDays(dischargeOffset - 3), dischargeDate: addDays(dischargeOffset), stomaType: 'ILEOSTOMY' } })
  r = await call('POST', `/api/patients/${pid}/plans/generate`, { token })
  return { pid, plans: r.json.data }
}

try {
  let r = await login('doctor1', '123456')
  const docToken = r.json.data.token, docId = r.json.data.user.id
  r = await login('admin', '123456')
  const adminToken = r.json.data.token

  // ===== 患者甲：逾期补录 + 低分预警 + 已读详情 =====
  const a = await setupPatient(docToken, P1, -3) // D0 已逾期 3 天，D7 在 4 天后
  const aD0 = a.plans[0], aD7 = a.plans[1]
  r = await call('GET', `/api/followups/${aD0.id}`, { token: docToken })
  const zeroAnswers = r.json.data.questions.map(q => ({ questionId: q.id, score: 0 }))

  r = await call('POST', `/api/followups/${aD0.id}/record`, { token: docToken, body: { answers: zeroAnswers, chiefComplaint: '造口周围皮肤发红', advice: '暂缓外出，加强护理' } })
  check('逾期补录未填原因被拒绝', r.status === 400 && r.json?.message === '已超过计划日，补录须填写未按时原因', JSON.stringify(r.json))

  r = await call('POST', `/api/followups/${aD0.id}/record`, { token: docToken, body: { answers: zeroAnswers, chiefComplaint: '造口周围皮肤发红', advice: '加强护理', lateReason: '患者外出延迟复诊' } })
  const recA = r.json?.data
  check('逾期补录成功并标记补录', r.json?.code === 0 && recA?.makeup === true && recA?.lateReason === '患者外出延迟复诊' && recA?.filledBy === 'STAFF' && recA?.mode === 'CLINIC', JSON.stringify(recA))
  check('自动评分输出总分/掌握率/需强化', recA?.totalScore === 0 && recA?.masteryRate === 0 && recA?.level === '需强化' && recA?.maxScore > 0, JSON.stringify({ t: recA?.totalScore, m: recA?.maxScore, rate: recA?.masteryRate, lv: recA?.level }))

  r = await call('GET', `/api/patients/${a.pid}/plans`, { token: docToken })
  const aD0After = r.json.data.find(p => p.id === aD0.id)
  check('补录后计划已完成且保留原计划日与实际随访日', aD0After.status === 'DONE' && aD0After.makeup === true && aD0After.originalPlanDate === addDays(-3) && aD0After.actualDate === TODAY, JSON.stringify(aD0After))

  r = await call('POST', `/api/followups/${aD0.id}/record`, { token: docToken, body: { answers: zeroAnswers, lateReason: 'x' } })
  check('已完成计划不可重复提交', r.status === 400 && r.json?.message === '该计划已完成随访', JSON.stringify(r.json))

  r = await call('PUT', `/api/followups/${aD0.id}/adjust`, { token: docToken, body: { planDate: TODAY, reason: '改期' } })
  check('已完成计划不可调整', r.status === 400 && r.json?.message === '该计划已完成，不可调整', JSON.stringify(r.json))

  r = await call('GET', '/api/warnings?status=PENDING', { token: docToken })
  let warns = (r.json?.data || []).filter(w => w.patientId === a.pid)
  check('掌握率低于 60% 自动生成预警', warns.length === 1 && /总分低于阈值/.test(warns[0].reason), JSON.stringify(warns))
  const warnId = warns[0].id
  r = await call('POST', `/api/warnings/${warnId}/handle`, { token: docToken, body: {} })
  check('预警处置结果必填', r.status === 400 && r.json?.message === '处置结果必填', JSON.stringify(r.json))
  r = await call('POST', `/api/warnings/${warnId}/handle`, { token: docToken, body: { result: '已电话指导造口护理，3 天后复评' } })
  check('预警处置成功并记录处置人与时间', r.json?.data?.status === 'HANDLED' && r.json?.data?.handledBy === docId && !!r.json?.data?.handledAt, JSON.stringify(r.json?.data))

  // 患者甲 D7：满分但命中预警选项
  r = await call('GET', `/api/followups/${aD7.id}`, { token: docToken })
  const fullAnswers = r.json.data.questions.map((q, i) => ({ questionId: q.id, score: q.maxScore, ...(i === 0 ? { warning: true } : {}) }))
  r = await call('POST', `/api/followups/${aD7.id}/record`, { token: docToken, body: { answers: fullAnswers, advice: '保持' } })
  const recA7 = r.json?.data
  check('满分掌握率 1 且判定为良好（非补录）', recA7?.masteryRate === 1 && recA7?.level === '良好' && recA7?.totalScore === recA7?.maxScore && recA7?.makeup === false, JSON.stringify({ rate: recA7?.masteryRate, lv: recA7?.level, mk: recA7?.makeup }))
  r = await call('GET', '/api/warnings?status=PENDING', { token: docToken })
  warns = (r.json?.data || []).filter(w => w.patientId === a.pid)
  check('命中预警症状触发预警且不误报低分', warns.length === 1 && /命中预警症状/.test(warns[0].reason) && !/低于阈值/.test(warns[0].reason), JSON.stringify(warns))

  // ===== 患者乙：失访风险 + 网络随访自填 + 催办 1 次 =====
  const b = await setupPatient(docToken, P2, -7) // D0 逾期 7 天=失访风险，D7 今天且网络随访
  const bD0 = b.plans[0], bD7 = b.plans[1], bD30 = b.plans[2]

  r = await call('GET', '/api/followups/todo', { token: docToken })
  const bRows = (r.json?.data || []).filter(x => x.patientId === b.pid)
  check('逾期满 7 天标记失访风险', bRows.find(x => x.planId === bD0.id)?.group === 'RISK' && bRows.find(x => x.planId === bD0.id)?.status === 'RISK', JSON.stringify(bRows.map(x => [x.timepoint, x.group, x.status])))
  check('今日网络随访归入 TODAY', bRows.find(x => x.planId === bD7.id)?.group === 'TODAY' && bRows.find(x => x.planId === bD7.id)?.mode === 'ONLINE', JSON.stringify(bRows.find(x => x.planId === bD7.id)))

  r = await call('POST', `/api/followups/${bD0.id}/remind`, { token: docToken })
  check('非网络随访不支持催办', r.status === 400 && r.json?.message === '仅网络随访支持催办', JSON.stringify(r.json))
  r = await call('POST', `/api/followups/${bD7.id}/remind`, { token: docToken })
  check('网络随访催办成功 1 次', r.json?.code === 0 && !!r.json?.data?.remindedAt, JSON.stringify(r.json))
  r = await call('POST', `/api/followups/${bD7.id}/remind`, { token: docToken })
  check('同一计划不可重复催办', r.status === 400 && r.json?.message === '该计划已催办过，不可重复催办', JSON.stringify(r.json))

  // 绑定患者乙（患者端生成码 → 医护扫码确认）并登录自填
  r = await call('POST', '/api/patient/bind-code', { body: { phone: P2.phone, inpatientNo: P2.inpatientNo } })
  r = await call('POST', '/api/bind/confirm', { token: docToken, body: { code: r.json.data.code } })
  ids.users.push(r.json.data.userId)
  r = await login(P2.phone, '123456')
  const patToken = r.json.data.token

  r = await call('GET', `/api/patient/plans/${bD7.id}`, { token: patToken })
  const patAnswers = r.json.data.questions.map(q => ({ questionId: q.id, score: q.maxScore }))
  r = await call('POST', `/api/patient/plans/${bD7.id}/submit`, { token: patToken, body: { answers: patAnswers, advice: '继续保持' } })
  check('患者自填网络随访问卷成功', r.json?.code === 0 && r.json?.data?.filledBy === 'PATIENT' && r.json?.data?.mode === 'ONLINE' && r.json?.data?.level === '良好', JSON.stringify(r.json?.data))

  r = await call('POST', `/api/patient/plans/${bD30.id}/submit`, { token: patToken, body: { answers: [] } })
  check('非网络随访时点患者不可自填', r.status === 400 && r.json?.message === '该时点不是网络随访，无法自填', JSON.stringify(r.json))
  r = await call('POST', `/api/patient/plans/${aD7.id}/submit`, { token: patToken, body: { answers: [] } })
  check('患者不能提交他人随访', r.status === 403, JSON.stringify(r.json))

  // ===== 量表管理 =====
  r = await call('GET', '/api/scales', { token: docToken })
  check('预置 5 份量表', (r.json?.data || []).length === 5, JSON.stringify((r.json?.data || []).map(x => x.scale.code)))
  const d7Scale = r.json.data.find(x => x.scale.code === 'SCALE_D7').scale
  r = await call('DELETE', `/api/scales/${d7Scale.id}`, { token: adminToken })
  check('已产生记录的量表删除降级为停用且保留历史记录', r.json?.code === 0 && r.json?.data?.enabled === false && Number(sql(`select count(*) from fu_scale where id=${d7Scale.id}`).trim()) === 1, JSON.stringify(r.json))
  await call('PUT', `/api/scales/${d7Scale.id}`, { token: adminToken, body: { enabled: true } })
  r = await call('POST', '/api/scales', { token: adminToken, body: { code: 'SCALE_T6', name: '验收临时量表', timepoint: 'D7', enabled: true } })
  const tmpScaleId = r.json?.data?.id
  check('新增临时量表成功', r.json?.code === 0 && tmpScaleId, JSON.stringify(r.json))
  r = await call('DELETE', `/api/scales/${tmpScaleId}`, { token: docToken })
  check('非科室负责人不可删除量表（403）', r.status === 403, JSON.stringify(r.json))
  r = await call('DELETE', `/api/scales/${tmpScaleId}`, { token: adminToken })
  check('未被引用的量表可直接删除', r.json?.code === 0 && Number(sql(`select count(*) from fu_scale where id=${tmpScaleId}`).trim()) === 0, JSON.stringify(r.json))

  // ===== 工作台与统计 =====
  r = await call('GET', '/api/dashboard/summary', { token: docToken })
  const sum = r.json?.data
  const sqlPending = Number(sql(`select count(*) from consult_ticket where status='PENDING' and doctor_id=${docId}`).trim())
  check('工作台返回五类待办与待回复工单数', sum && ['TODAY', 'TOMORROW', 'OVERDUE', 'RISK', 'DONE', 'pendingTickets', 'list'].every(k => k in sum) && sum.pendingTickets === sqlPending, JSON.stringify({ keys: Object.keys(sum || {}), pendingTickets: sum?.pendingTickets, sqlPending }))

  r = await call('GET', `/api/dashboard/stats?from=${addDays(-30)}&to=${TODAY}`, { token: docToken })
  const st = r.json?.data
  const ourRows = (st?.detail || []).filter(x => x.patientId === a.pid || x.patientId === b.pid)
  check('统计包含完成率/按时完成率/逾期率/失访风险/满意度均分', st && ['total', 'done', 'completionRate', 'onTimeRate', 'overdueRate', 'riskCount', 'satisfactionAvg', 'detail'].every(k => k in st), JSON.stringify(st && Object.keys(st)))
  check('统计明细含本次两名患者且按数据范围统计', ourRows.length === 3, JSON.stringify(ourRows.map(x => [x.patientName, x.timepoint, x.status])))
  const doneRows = ourRows.filter(x => x.status === 'DONE').length
  check('完成与失访风险统计与数据一致', doneRows === 2 && st.riskCount >= 1 && st.done >= 2, JSON.stringify({ doneRows, riskCount: st.riskCount, done: st.done }))

  r = await call('GET', '/api/dashboard/stats?from=2020-01-01&to=2020-01-02', { token: docToken })
  check('无数据时满意度均分为 null 且完成率为 0', r.json?.data?.total === 0 && r.json?.data?.satisfactionAvg === null && r.json?.data?.completionRate === 0, JSON.stringify(r.json?.data && { total: r.json.data.total, sat: r.json.data.satisfactionAvg }))
} finally {
  if (ids.patients.length) {
    const pids = ids.patients.join(',')
    const phishing = `patient_id in (${pids})`
    for (const t of ['fu_warning', 'fu_record', 'fu_plan', 'med_surgery_info', 'pat_binding', 'pat_bind_code']) sql(`delete from ${t} where ${phishing}`)
    sql(`delete from pat_patient where id in (${pids})`)
    if (ids.users.length) sql(`delete from sys_user where id in (${ids.users.join(',')})`)
    sql(`delete from sys_operation_log where target like '%模块六验收%' or target like '%计划:%'`)
    sql(`delete from fu_scale_question where scale_id in (select id from fu_scale where code = 'SCALE_T6')`)
    sql(`delete from fu_scale where code = 'SCALE_T6'`)
  }
}
done()
