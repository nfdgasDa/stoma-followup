// 模块十四 管理端完善验收：医院管理、科室管理、医护人员个人二维码、患者扫码注册、患者档案（基本信息 + 家属信息）
import { call, check, done, login, sql } from './lib.mjs'

const PHONE = '13999990001'
const FAMILY_PHONE = '13777770001'
const INPATIENT = 'ZY-MGMT-014'
const DEPT_NAME = '管理端验收科室'
const PHONE2 = '13999990002'
const INPATIENT2 = 'ZY-MGMT-014-B'

function cleanup() {
  const ids = sql(`select id from pat_patient where phone in ('${PHONE}','${PHONE2}') or inpatient_no in ('${INPATIENT}','${INPATIENT2}')`).trim().split(/\s+/).filter(Boolean)
  for (const id of ids) {
    sql(`delete from pat_binding where patient_id=${id}`)
    sql(`delete from pat_patient where id=${id}`)
  }
  sql(`delete from sys_user where username in ('${PHONE}','${PHONE2}')`)
  sql(`delete from org_department where name like '${DEPT_NAME}%'`)
  sql(`delete from org_hospital where name like '验收医院%'`)
  sql(`delete from sys_operation_log where target like '%${DEPT_NAME}%' or target like '%验收医院%' or target like '%管理端验收%'`)
}

cleanup()
const admin = await login('admin', '123456')
const token = admin.json?.data?.token
check('科室负责人登录成功', admin.json?.code === 0 && !!token, JSON.stringify(admin.json))

// ---- 医院管理 ----
let r = await call('GET', '/api/admin/hospitals', { token })
check('医院列表存在预置医院', (r.json?.data || []).some(h => h.name === '重庆医科大学附属第一医院'), JSON.stringify(r.json?.data))

r = await call('POST', '/api/admin/hospitals', { token, body: { name: '' } })
check('医院名称必填校验', r.status === 400 && r.json?.message === '医院名称必填', JSON.stringify(r.json))

r = await call('POST', '/api/admin/hospitals', { token, body: { name: '验收医院A', level: '二级甲等', address: '验收地址', phone: '023-00000000' } })
const newHospId = r.json?.data?.id
check('新增医院成功', r.json?.code === 0 && !!newHospId, JSON.stringify(r.json))

r = await call('PUT', `/api/admin/hospitals/${newHospId}`, { token, body: { name: '验收医院A', level: '三级乙等', address: '验收地址2', phone: '023-11111111' } })
check('编辑医院信息成功', r.json?.code === 0 && r.json?.data?.level === '三级乙等' && r.json?.data?.address === '验收地址2', JSON.stringify(r.json))

// ---- 科室管理 ----
r = await call('POST', '/api/admin/departments', { token, body: { name: '', hospitalId: newHospId } })
check('科室名称必填校验', r.status === 400 && r.json?.message === '科室名称必填', JSON.stringify(r.json))

r = await call('POST', '/api/admin/departments', { token, body: { name: DEPT_NAME, intro: '临时验收科室', hospitalId: newHospId, status: 'ACTIVE' } })
const deptId = r.json?.data?.id
check('新增科室成功并关联医院', r.json?.code === 0 && r.json?.data?.hospitalId === newHospId, JSON.stringify(r.json))

r = await call('PUT', `/api/admin/departments/${deptId}`, { token, body: { name: DEPT_NAME + '2', intro: '简介已更新', status: 'DISABLED' } })
check('编辑科室与状态切换成功', r.json?.code === 0 && r.json?.data?.name === DEPT_NAME + '2' && r.json?.data?.status === 'DISABLED', JSON.stringify(r.json))

r = await call('DELETE', `/api/admin/departments/${deptId}`, { token })
check('未被引用的科室可删除', r.json?.code === 0, JSON.stringify(r.json))

r = await call('DELETE', '/api/admin/departments/1', { token })
check('存在用户/患者的科室不可删除', r.status === 400 && /存在用户/.test(r.json?.message || ''), JSON.stringify(r.json))

// ---- 医护人员管理 + 个人二维码 ----
r = await call('GET', '/api/admin/staff', { token })
const staffList = r.json?.data || []
const doctor = staffList.find(u => u.role === 'DOCTOR')
check('医护人员列表返回科室名称', staffList.length >= 2 && staffList.some(u => u.realName === '李护士' && u.deptName === '肠外科'), JSON.stringify(staffList.map(u => [u.realName, u.deptName])))

r = await call('GET', '/api/admin/staff', { token: 'invalid-token' })
check('未登录/无效 token 访问医护列表返回 401', r.status === 401, `status=${r.status}`)

const doc = await login('doctor1', '123456')
r = await call('GET', '/api/admin/staff', { token: doc.json?.data?.token })
check('普通医护访问管理接口返回 403', r.status === 403, `status=${r.status}`)

check('医护人员含个人二维码链接', !!doctor && /\/patient\/register\?staffId=\d+$/.test(doctor.qrContent || ''), doctor?.qrContent)

const staffIdMatch = doctor?.qrContent?.match(/staffId=(\d+)/)
const staffId = staffIdMatch ? Number(staffIdMatch[1]) : 0

r = await call('GET', `/api/patient/register/staff/${staffId}`)
const pub = r.json?.data
check('公开接口返回扫码医护信息（含科室与医院）', r.status === 200 && pub?.name === '李护士' && pub?.deptName === '肠外科' && pub?.hospitalName === '重庆医科大学附属第一医院', JSON.stringify(pub))

r = await call('GET', '/api/patient/register/staff/999999')
check('无效医护编号返回明确错误', r.status === 400 && /不存在/.test(r.json?.message || ''), JSON.stringify(r.json))

// ---- 患者扫码注册：填写基本信息 + 家属信息 ----
const baseReg = { staffId, name: '管理端验收患者', gender: 'M', age: 55, phone: PHONE, inpatientNo: INPATIENT, address: '重庆市验收路1号', familyName: '验收家属', familyRelation: '子女', familyPhone: FAMILY_PHONE }

r = await call('POST', '/api/patient/register', { body: { ...baseReg, familyName: '' } })
check('注册缺少家属信息被拒绝', r.status === 400 && r.json?.message === '家属姓名、关系、联系电话必填', JSON.stringify(r.json))

r = await call('POST', '/api/patient/register', { body: { ...baseReg, familyPhone: '12345' } })
check('注册家属手机号格式校验', r.status === 400 && r.json?.message === '家属手机号格式不正确', JSON.stringify(r.json))

r = await call('POST', '/api/patient/register', { body: baseReg })
const pid = r.json?.data?.patientId
check('扫码注册成功并建立一对一绑定', r.json?.code === 0 && r.json?.data?.username === PHONE && r.json?.data?.doctorId === staffId && r.json?.data?.doctorName === '李护士', JSON.stringify(r.json))

r = await call('GET', `/api/patients/${pid}`, { token })
const d = r.json?.data
check('患者档案保存基本信息与家属信息', d?.name === '管理端验收患者' && d?.address === '重庆市验收路1号' && d?.familyName === '验收家属' && d?.familyRelation === '子女' && d?.familyPhone === FAMILY_PHONE, JSON.stringify({ address: d?.address, familyName: d?.familyName, familyRelation: d?.familyRelation, familyPhone: d?.familyPhone }))
check('患者档案展示科室与主管医护名称', d?.deptName === '肠外科' && d?.doctorName === '李护士' && d?.bound === true, JSON.stringify({ deptName: d?.deptName, doctorName: d?.doctorName, bound: d?.bound }))

const patientLogin = await login(PHONE, '123456')
check('注册即开通患者登录账号（初始密码 123456）', patientLogin.json?.code === 0 && patientLogin.json?.data?.user?.role === 'PATIENT', JSON.stringify(patientLogin.json?.data?.user))

r = await call('POST', '/api/patient/register', { body: baseReg })
check('已绑定患者不可重复扫码注册', r.status === 400 && /已完成绑定/.test(r.json?.message || ''), JSON.stringify(r.json))

// ---- 患者档案编辑 ----
r = await call('PUT', `/api/patients/${pid}`, { token, body: { name: '管理端验收患者', gender: 'M', age: 56, phone: PHONE, inpatientNo: INPATIENT, address: '重庆市验收路2号', familyName: '验收家属2', familyRelation: '配偶', familyPhone: FAMILY_PHONE } })
check('可编辑患者基本与家属信息', r.json?.code === 0 && r.json?.data?.age === 56 && r.json?.data?.address === '重庆市验收路2号' && r.json?.data?.familyRelation === '配偶' && r.json?.data?.familyName === '验收家属2', JSON.stringify(r.json))

r = await call('PUT', `/api/patients/${pid}`, { token, body: { phone: '13999990009' } })
check('已开通账号患者不可修改手机号', r.status === 400 && /不可修改手机号/.test(r.json?.message || ''), JSON.stringify(r.json))

r = await call('PUT', `/api/patients/${pid}`, { token: patientLogin.json?.data?.token, body: { familyName: '患者自行修改', familyPhone: FAMILY_PHONE } })
check('患者账号不可编辑患者档案（403）', r.status === 403, `status=${r.status}`)

// ---- 权限 ----
r = await call('POST', '/api/admin/hospitals', { body: { name: '验收医院B' } })
check('未登录不可新增医院（401）', r.status === 401, `status=${r.status}`)

cleanup()
done()
