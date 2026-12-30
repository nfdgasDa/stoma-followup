// 模块二 patient-bind 验收脚本
import { call, check, done, login, sql } from './lib.mjs'

const PHONE = '13911110001'
const INPATIENT = 'M02ZY0001'
const DOC2 = 'm02_doctor'
let created = { userIds: [], patientIds: [] }

// 登录准备
let r = await login('admin', '123456')
const adminToken = r.json.data.token
r = await login('doctor1', '123456')
const doc1Token = r.json.data.token
const doc1Id = r.json.data.user.id

// 1. 建档校验
r = await call('POST', '/api/patients', { token: doc1Token, body: { name: '绑定验收患者', gender: 'M', age: 60, phone: '12345', inpatientNo: INPATIENT } })
check('手机号格式错误阻止保存', r.status === 400 && r.json?.message === '手机号格式不正确', JSON.stringify(r.json))

r = await call('POST', '/api/patients', { token: doc1Token, body: { phone: PHONE, inpatientNo: INPATIENT } })
check('姓名手机号住院号必填', r.status === 400 && r.json?.message === '姓名、手机号、住院号必填', JSON.stringify(r.json))

r = await call('POST', '/api/patients', { token: doc1Token, body: { name: '绑定验收患者', gender: 'M', age: 60, phone: PHONE, inpatientNo: INPATIENT } })
check('建档成功且自动归属主管医护', r.json?.code === 0 && r.json?.data?.doctorId === doc1Id, JSON.stringify(r.json))
const patientId = r.json.data.id
created.patientIds.push(patientId)

r = await call('POST', '/api/patients', { token: doc1Token, body: { name: '重复住院号', gender: 'F', age: 55, phone: '13911110002', inpatientNo: INPATIENT } })
check('住院号科室内重复被拒绝', r.status === 400 && r.json?.message === '住院号已存在', JSON.stringify(r.json))

r = await call('GET', `/api/patients/${patientId}`, { token: doc1Token })
check('建档后可查看档案详情', r.json?.code === 0 && r.json?.data?.bound === false && r.json?.data?.bindings?.length === 0, JSON.stringify(r.json))

// 2. 绑定码生成与校验
r = await call('POST', `/api/patients/${patientId}/bind-code`, { token: doc1Token })
const code = r.json?.data?.code
check('生成 6 位绑定码与二维码内容', /^\d{6}$/.test(code || '') && r.json?.data?.qrContent === 'stoma://bind?code=' + code && !!r.json?.data?.expireAt, JSON.stringify(r.json))

r = await call('POST', '/api/patient/bind', { body: { code: code === '999999' ? '999998' : '999999' } })
check('错误绑定码返回 1001 与失效提示', r.status === 400 && r.json?.code === 1001 && r.json?.message === '绑定码已失效，请联系医护人员重新获取', JSON.stringify(r.json))

r = await call('POST', '/api/patient/bind', { body: { code, phone: PHONE } })
check('绑定码绑定成功并创建患者账号', r.json?.code === 0 && r.json?.data?.patientId === patientId && r.json?.data?.username === PHONE, JSON.stringify(r.json))
created.userIds.push(r.json.data.userId)

r = await call('POST', '/api/patient/bind', { body: { code, phone: PHONE } })
check('已绑定患者重复扫码返回 1002', r.status === 400 && r.json?.code === 1002 && r.json?.message === '已绑定，无需重复绑定', JSON.stringify(r.json))

r = await call('POST', `/api/patients/${patientId}/bind-code`, { token: doc1Token })
check('已绑定患者不可再生成绑定码（1002）', r.status === 400 && r.json?.code === 1002, JSON.stringify(r.json))

// 3. 绑定码过期控制（第二个患者，SQL 夹具置为已过期）
r = await call('POST', '/api/patients', { token: doc1Token, body: { name: '过期码患者', gender: 'F', age: 58, phone: '13911110009', inpatientNo: 'M02ZY0002' } })
const patient2Id = r.json.data.id
created.patientIds.push(patient2Id)
r = await call('POST', `/api/patients/${patient2Id}/bind-code`, { token: doc1Token })
const expiredCode = r.json.data.code
sql(`update pat_bind_code set expire_at = date_sub(now(), interval 1 hour) where code = '${expiredCode}' and used = 0`)
r = await call('POST', '/api/patient/bind', { body: { code: expiredCode, phone: '13911110009' } })
check('过期绑定码返回 1001 且不生成绑定关系', r.status === 400 && r.json?.code === 1001 && r.json?.message === '绑定码已失效，请联系医护人员重新获取', JSON.stringify(r.json))
r = await call('GET', `/api/patients/${patient2Id}`, { token: doc1Token })
check('过期绑定码未生成绑定关系', r.json?.data?.bound === false && r.json?.data?.bindings?.length === 0, JSON.stringify(r.json?.data))

// 4. 患者端登录与越权
r = await login(PHONE, '123456')
check('患者以绑定手机号登录成功', r.json?.code === 0 && r.json?.data?.user?.role === 'PATIENT', JSON.stringify(r.json))
const patientToken = r.json.data.token

r = await call('GET', '/api/patient/me', { token: patientToken })
check('患者查看本人档案', r.json?.data?.patient?.id === patientId, JSON.stringify(r.json))

r = await call('GET', '/api/patients', { token: patientToken })
check('患者访问患者列表返回 403', r.status === 403, `status=${r.status}`)
r = await call('POST', '/api/patients', { token: patientToken, body: { name: '越权建档', phone: '13911110003', inpatientNo: 'M02ZY9999' } })
check('患者越权建档返回 403', r.status === 403, `status=${r.status}`)
r = await call('POST', `/api/patients/${patientId}/bind-code`, { token: patientToken })
check('患者越权生成绑定码返回 403', r.status === 403, `status=${r.status}`)
r = await call('POST', `/api/patients/${patientId}/rebind`, { token: patientToken, body: { newDoctorId: doc1Id, reason: '自助改绑' } })
check('患者端不可自行改绑（403）', r.status === 403, `status=${r.status}`)

// 5. 改绑
r = await call('POST', '/api/admin/users', { token: adminToken, body: { username: DOC2, realName: '模块二验收医护', role: 'DOCTOR', deptId: 1, staffNo: 'M02-D001', phone: '13911110008' } })
check('创建改绑目标医护成功', r.json?.code === 0, JSON.stringify(r.json))
const doc2Id = r.json.data.id
created.userIds.push(doc2Id)
r = await login(DOC2, '123456')
const doc2Token = r.json.data.token

r = await call('POST', `/api/patients/${patientId}/rebind`, { token: doc1Token, body: { newDoctorId: doc2Id } })
check('改绑原因缺失被拒绝', r.status === 400 && r.json?.message === '改绑原因必填', JSON.stringify(r.json))

r = await call('POST', `/api/patients/${patientId}/rebind`, { token: doc1Token, body: { newDoctorId: created.userIds[0], reason: '目标为患者账号' } })
check('改绑目标必须是医护', r.status === 400 && r.json?.message === '目标账号不是医护', JSON.stringify(r.json))

r = await call('POST', `/api/patients/${patientId}/rebind`, { token: doc1Token, body: { newDoctorId: doc2Id, reason: '主管医护调整' } })
check('改绑成功并返回新的生效绑定', r.json?.code === 0 && r.json?.data?.doctorId === doc2Id && r.json?.data?.status === 'ACTIVE', JSON.stringify(r.json))

r = await call('GET', `/api/patients/${patientId}`, { token: adminToken })
const bindings = r.json?.data?.bindings || []
const released = bindings.find(b => b.status === 'RELEASED')
const active = bindings.find(b => b.status === 'ACTIVE')
check('改绑后旧绑定置已解绑并保留历史', bindings.length === 2 && released?.doctorId === doc1Id && released?.releaseReason === '主管医护调整' && released?.releasedAt, JSON.stringify(bindings))
check('改绑后新绑定即时生效且患者归属更新', active?.doctorId === doc2Id && r.json?.data?.doctorId === doc2Id && r.json?.data?.bound === true, JSON.stringify(r.json?.data))

r = await call('GET', '/api/admin/logs?type=REBIND', { token: adminToken })
check('改绑写入操作日志', (r.json?.data || []).some(l => (l.target || '').includes('绑定验收患者')), JSON.stringify(r.json?.data))

// 6. 数据范围
r = await call('GET', '/api/patients?keyword=M02ZY0001', { token: doc1Token })
check('原主管医护列表不再包含已改绑患者', (r.json?.data || []).length === 0, JSON.stringify(r.json?.data))
r = await call('GET', `/api/patients/${patientId}`, { token: doc1Token })
check('原主管医护查看已改绑患者返回 403', r.status === 403, `status=${r.status}`)
r = await call('GET', '/api/patients?keyword=M02ZY0001', { token: doc2Token })
check('新主管医护可见该患者', (r.json?.data || []).some(p => p.id === patientId), JSON.stringify(r.json?.data))
r = await call('GET', '/api/patients?keyword=M02ZY', { token: adminToken })
check('科室负责人可查看全科患者', (r.json?.data || []).length >= 2, JSON.stringify(r.json?.data))

// 清理验收数据
sql(`delete from pat_binding where patient_id in (${created.patientIds.join(',')})`)
sql(`delete from pat_bind_code where patient_id in (${created.patientIds.join(',')})`)
sql(`delete from pat_patient where id in (${created.patientIds.join(',')})`)
sql(`delete from sys_user where id in (${created.userIds.join(',')})`)
sql(`delete from sys_operation_log where target like '%绑定验收患者%' or target like '%过期码患者%'`)
done()
