// 模块三 pre-discharge-assessment 验收脚本
import { call, check, done, login, sql } from './lib.mjs'

const DIMS = { dimLocal: '造口血运良好', dimSelfCare: '可独立更换造口袋', dimKnowledge: '掌握饮食与复诊要点', dimPsycho: '家属支持良好' }
let patientId = null

try {
  let r = await login('doctor1', '123456')
  const docToken = r.json.data.token

  r = await call('POST', '/api/patients', { token: docToken, body: { name: '模块三验收患者', gender: 'M', age: 62, phone: '13922220001', inpatientNo: 'M03ZY0001' } })
  patientId = r.json.data.id
  const url = `/api/patients/${patientId}/assessments`

  r = await call('POST', url, { token: docToken, body: { independentChange: true } })
  check('四维度缺失被拒绝', r.status === 400 && r.json?.message === '四个维度均须录入评估结果', JSON.stringify(r.json))

  r = await call('POST', url, { token: docToken, body: { ...DIMS } })
  check('硬性指标未填写被拒绝', r.status === 400 && /请评估硬性指标/.test(r.json?.message || ''), JSON.stringify(r.json))

  r = await call('POST', url, { token: docToken, body: { ...DIMS, independentChange: false, conclusion: 'ELIGIBLE', deferReason: '需再指导', recheckDate: '2027-01-05' } })
  check('硬性指标未达标时不能选可出院', r.status === 400 && r.json?.message === '硬性指标未达标，出院结论只能为暂缓出院', JSON.stringify(r.json))

  r = await call('POST', url, { token: docToken, body: { ...DIMS, independentChange: false, conclusion: 'DEFER', recheckDate: '2027-01-05' } })
  check('暂缓出院缺少原因被拒绝', r.status === 400 && r.json?.message === '硬性指标未达标须填写原因', JSON.stringify(r.json))

  r = await call('POST', url, { token: docToken, body: { ...DIMS, independentChange: false, conclusion: 'DEFER', deferReason: '更换手法不熟练' } })
  check('暂缓出院缺少复评日期被拒绝', r.status === 400 && r.json?.message === '硬性指标未达标须填写复评日期', JSON.stringify(r.json))

  r = await call('POST', url, { token: docToken, body: { ...DIMS, independentChange: false, conclusion: '暂缓出院', deferReason: '更换手法不熟练', recheckDate: '2027-01-05' } })
  check('硬性指标未达标可保存暂缓出院记录', r.json?.code === 0 && r.json?.data?.conclusion === 'DEFER' && r.json?.data?.assessorName === '李护士', JSON.stringify(r.json))

  r = await call('POST', url, { token: docToken, body: { ...DIMS, independentChange: true } })
  check('硬性指标达标默认结论为可出院', r.json?.code === 0 && r.json?.data?.conclusion === 'ELIGIBLE', JSON.stringify(r.json))
  const eligibleId = r.json.data.id

  r = await call('POST', url, { token: docToken, body: { ...DIMS, independentChange: true, conclusion: '暂缓出院' } })
  check('达标但选暂缓出院仍须填写原因', r.status === 400 && r.json?.message === '暂缓出院须填写原因', JSON.stringify(r.json))

  r = await call('GET', url, { token: docToken })
  check('评估记录按时间倒序返回两条', r.json?.data?.length === 2 && r.json?.data?.[0]?.id === eligibleId, JSON.stringify(r.json?.data))

  // 患者越权提交
  r = await login('13800001111', '123456')
  const patientToken = r.json.data.token
  r = await call('GET', '/api/patient/me', { token: patientToken })
  const ownPid = r.json?.data?.patient?.id
  r = await call('POST', `/api/patients/${ownPid}/assessments`, { token: patientToken, body: { ...DIMS, independentChange: true } })
  check('患者提交评估返回 403', r.status === 403, JSON.stringify(r.json))
} finally {
  if (patientId) {
    sql(`delete from fu_assessment where patient_id = ${patientId}`)
    sql(`delete from pat_patient where id = ${patientId}`)
    sql(`delete from sys_operation_log where target like '%模块三验收患者%'`)
  }
}
done()
