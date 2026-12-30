// 模块四 surgery-info 验收脚本
import { call, check, done, login, sql } from './lib.mjs'

const BODY = { inpatientNo: 'M04ZY0001', name: '模块四验收患者', age: 61, gender: 'M', phone: '13933330001', surgeryName: '腹腔镜直肠癌根治术＋回肠造口术', surgeryDate: '2026-12-20', dischargeDate: '2026-12-26', stomaType: 'ILEOSTOMY', stomaNature: 'TEMPORARY', stomaPosition: '右下腹', primaryDisease: '直肠癌', complications: '无' }
let patientId = null

try {
  let r = await login('doctor1', '123456')
  const docToken = r.json.data.token

  r = await call('POST', '/api/patients', { token: docToken, body: { name: BODY.name, gender: 'M', age: 61, phone: BODY.phone, inpatientNo: BODY.inpatientNo } })
  patientId = r.json.data.id
  const url = `/api/patients/${patientId}/surgery`

  r = await call('POST', `/api/patients/${patientId}/plans/generate`, { token: docToken })
  check('未录入出院日期时生成计划被拒绝', r.status === 400 && r.json?.message === '请先补录出院日期', JSON.stringify(r.json))

  r = await call('PUT', url, { token: docToken, body: { ...BODY, dischargeDate: null } })
  check('出院日期为空阻止保存', r.status === 400 && r.json?.message === '住院号、手术日期、出院日期、造口类型为必填项', JSON.stringify(r.json))

  r = await call('PUT', url, { token: docToken, body: { ...BODY, stomaType: '' } })
  check('造口类型为空阻止保存', r.status === 400 && r.json?.message === '住院号、手术日期、出院日期、造口类型为必填项', JSON.stringify(r.json))

  r = await call('PUT', url, { token: docToken, body: BODY })
  check('必填项齐全保存成功', r.json?.code === 0 && r.json?.data?.dischargeDate === '2026-12-26' && r.json?.data?.stomaType === 'ILEOSTOMY', JSON.stringify(r.json))
  const firstId = r.json?.data?.id

  r = await call('GET', url, { token: docToken })
  check('手术信息可查询', r.json?.data?.surgeryName === BODY.surgeryName && r.json?.data?.stomaNature === 'TEMPORARY', JSON.stringify(r.json))

  r = await call('PUT', url, { token: docToken, body: { ...BODY, stomaPosition: '左下腹', complications: '造口周围轻度红肿' } })
  check('重复保存为覆盖更新（主键不变）', r.json?.code === 0 && r.json?.data?.id === firstId, JSON.stringify(r.json))

  r = await call('GET', `/api/patients/${patientId}`, { token: docToken })
  check('患者详情仅一条手术信息且已更新', r.json?.data?.surgery?.stomaPosition === '左下腹' && r.json?.data?.surgery?.complications === '造口周围轻度红肿', JSON.stringify(r.json?.data?.surgery))
  const count = Number(sql(`select count(*) from med_surgery_info where patient_id = ${patientId}`).trim())
  check('数据库仅保留一条手术信息', count === 1, 'count=' + count)

  r = await call('GET', '/api/patients?keyword=M04ZY0001', { token: docToken })
  check('可按住院号检索患者', (r.json?.data || []).some(p => p.id === patientId), JSON.stringify(r.json?.data))
  r = await call('GET', `/api/patients/${patientId}`, { token: docToken })
  check('患者详情可查看手术信息', r.json?.data?.surgery?.inpatientNo === 'M04ZY0001', JSON.stringify(r.json?.data?.surgery))
} finally {
  if (patientId) {
    sql(`delete from med_surgery_info where patient_id = ${patientId}`)
    sql(`delete from pat_patient where id = ${patientId}`)
    sql(`delete from sys_operation_log where target like '%模块四验收患者%'`)
  }
}
done()
