// 模块十一 patient-bind-qr 验收：医生扫患者码形成一对一绑定
import { call, check, done, login, sql } from './lib.mjs'

const P = { name: '模块十一验收患者', phone: '13966660001', inpatientNo: 'M11ZY0001' }
const DOC_B = 'm11_doctor'
let pid = null

function cleanup() {
  const pids = `select id from pat_patient where inpatient_no in ('M11ZY0001','M11ZY0002')`
  sql(`delete from pat_binding where patient_id in (${pids})`)
  sql(`delete from pat_bind_code where patient_id in (${pids})`)
  sql(`delete from pat_patient where inpatient_no in ('M11ZY0001','M11ZY0002')`)
  sql(`delete from sys_user where username in ('${DOC_B}','${P.phone}','13966660002')`)
  sql(`delete from sys_operation_log where target like '%模块十一验收%' or target like '%患者端生成绑定码%' or target like '%扫码确认绑定%'`)
}

let r = await login('admin', '123456')
const adminToken = r.json.data.token
r = await login('doctor1', '123456')
const docAToken = r.json.data.token
const docAId = r.json.data.user.id
cleanup()

// 第二位医生（扫码人）
r = await call('POST', '/api/admin/users', { token: adminToken, body: { username: DOC_B, realName: '模块十一扫码医生', role: 'DOCTOR', deptId: 1, staffNo: 'M11-D001', phone: '13966660099' } })
check('创建扫码医生账号成功', r.json?.code === 0, JSON.stringify(r.json))
const docBId = r.json.data.id
r = await login(DOC_B, '123456')
const docBToken = r.json.data.token

// 医生 A 建档
r = await call('POST', '/api/patients', { token: docAToken, body: { name: P.name, gender: 'F', age: 61, phone: P.phone, inpatientNo: P.inpatientNo } })
check('医生 A 建档成功且初始归属医生 A', r.json?.code === 0 && r.json?.data?.doctorId === docAId, JSON.stringify(r.json))
pid = r.json.data.id

// 患者端生成绑定码（公开接口）
r = await call('POST', '/api/patient/bind-code', { body: { phone: P.phone, inpatientNo: P.inpatientNo } })
const code = r.json?.data?.code
check('患者端生成绑定码并返回医护端确认链接', r.json?.code === 0 && /^\d{6}$/.test(code || '') && /\/staff\/bind\?code=\d{6}$/.test(r.json?.data?.qrContent || ''), JSON.stringify(r.json))

// 未登录调用医护接口被拦截
r = await call('GET', `/api/bind/preview?code=${code}`)
check('未登录访问绑定预览返回 401', r.status === 401, `status=${r.status}`)

// 医生 B 扫码预览并确认
r = await call('GET', `/api/bind/preview?code=${code}`, { token: docBToken })
check('扫码医生可预览患者信息且手机号脱敏', r.json?.code === 0 && r.json?.data?.name === P.name && r.json?.data?.phoneMasked === '139****0001' && !JSON.stringify(r.json?.data).includes(P.phone), JSON.stringify(r.json?.data))

r = await call('POST', '/api/bind/confirm', { token: docBToken, body: { code } })
check('扫码医生确认绑定成功且归属扫码医生', r.json?.code === 0 && r.json?.data?.patientId === pid && r.json?.data?.doctorId === docBId, JSON.stringify(r.json?.data))

// 一对一绑定结果
r = await call('GET', `/api/patients/${pid}`, { token: adminToken })
const d = r.json?.data
const act = (d?.bindings || []).filter(b => b.status === 'ACTIVE')
check('患者仅存在一条生效绑定且医生为扫码人', d?.bound === true && act.length === 1 && act[0].doctorId === docBId, JSON.stringify(d?.bindings))
check('患者主管医生更新为扫码医生', d?.doctorId === docBId, JSON.stringify({ doctorId: d?.doctorId }))

// 原医生 A 不再可见，扫码医生 B 可见
r = await call('GET', `/api/patients?keyword=${P.inpatientNo}`, { token: docAToken })
check('原医生 A 列表不再包含该患者', (r.json?.data || []).length === 0, JSON.stringify(r.json?.data))
r = await call('GET', `/api/patients/${pid}`, { token: docAToken })
check('原医生 A 查看该患者返回 403', r.status === 403, `status=${r.status}`)
r = await call('GET', `/api/patients?keyword=${P.inpatientNo}`, { token: docBToken })
check('扫码医生 B 可见该患者', (r.json?.data || []).some(p => p.id === pid), JSON.stringify(r.json?.data))

// 患者端登录与状态
r = await call('GET', `/api/patient/bind-status?code=${code}`)
check('患者端轮询显示已绑定且码失效', r.json?.data?.bound === true && r.json?.data?.valid === false, JSON.stringify(r.json?.data))
r = await login(P.phone, '123456')
check('患者以手机号与初始密码登录成功', r.json?.code === 0 && r.json?.data?.user?.role === 'PATIENT', JSON.stringify(r.json))
const patToken = r.json.data.token
r = await call('GET', '/api/patient/me', { token: patToken })
check('患者端档案归属扫码医生', r.json?.data?.patient?.id === pid && r.json?.data?.patient?.doctorId === docBId, JSON.stringify(r.json?.data?.patient && { id: r.json.data.patient.id, doctorId: r.json.data.patient.doctorId }))

// 已绑定不可重复
r = await call('GET', `/api/bind/preview?code=${code}`, { token: docBToken })
check('已绑定后再次预览返回 1002', r.status === 400 && r.json?.code === 1002 && r.json?.message === '已绑定，无需重复绑定', JSON.stringify(r.json))
r = await call('POST', '/api/bind/confirm', { token: docAToken, body: { code } })
check('其他医生再用旧码确认返回 1002', r.status === 400 && r.json?.code === 1002, JSON.stringify(r.json))

// 未知码 / 权限
r = await call('GET', '/api/patient/bind-status?code=000000')
check('未知绑定码状态查询返回无效未绑定', r.json?.data?.valid === false && r.json?.data?.bound === false, JSON.stringify(r.json?.data))
r = await call('POST', '/api/bind/confirm', { token: docBToken, body: { code: '000000' } })
check('未知绑定码确认返回 1001', r.status === 400 && r.json?.code === 1001 && r.json?.message === '绑定码已失效，请患者在患者端重新生成', JSON.stringify(r.json))
r = await call('GET', `/api/bind/preview?code=000000`, { token: patToken })
check('患者 token 调用预览返回 403', r.status === 403, `status=${r.status}`)
r = await call('POST', '/api/bind/confirm', { token: patToken, body: { code: '000000' } })
check('患者 token 调用确认返回 403', r.status === 403, `status=${r.status}`)

// 新码使旧码失效（未绑定患者）
r = await call('POST', '/api/patients', { token: docAToken, body: { name: '模块十一验收患者2', gender: 'M', age: 52, phone: '13966660002', inpatientNo: 'M11ZY0002' } })
const pid2 = r.json.data.id
r = await call('POST', '/api/patient/bind-code', { body: { phone: '13966660002', inpatientNo: 'M11ZY0002' } })
const c1 = r.json.data.code
r = await call('POST', '/api/patient/bind-code', { body: { phone: '13966660002', inpatientNo: 'M11ZY0002' } })
const c2 = r.json.data.code
r = await call('POST', '/api/bind/confirm', { token: docAToken, body: { code: c1 } })
check('重新生成后旧码不可用于确认', r.status === 400 && r.json?.code === 1001, JSON.stringify(r.json))
r = await call('POST', '/api/bind/confirm', { token: docAToken, body: { code: c2 } })
check('重新生成的新码可正常确认', r.json?.code === 0 && r.json?.data?.doctorId === docAId, JSON.stringify(r.json))

// 清理
cleanup()
done()
