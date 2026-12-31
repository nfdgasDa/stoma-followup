// 模块十四 管理端完善验收：医院管理、科室管理、医护人员管理、患者档案（基本信息 + 家属信息）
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

// ---- 医护人员管理 ----
r = await call('GET', '/api/admin/staff', { token })
const staffList = r.json?.data || []
const doctor = staffList.find(u => u.role === 'DOCTOR')
check('医护人员列表返回科室名称', staffList.length >= 2 && staffList.some(u => u.realName === '李护士' && u.deptName === '肠外科'), JSON.stringify(staffList.map(u => [u.realName, u.deptName])))

r = await call('GET', '/api/admin/staff', { token: 'invalid-token' })
check('未登录/无效 token 访问医护列表返回 401', r.status === 401, `status=${r.status}`)

const doc = await login('doctor1', '123456')
r = await call('GET', '/api/admin/staff', { token: doc.json?.data?.token })
check('普通医护访问管理接口返回 403', r.status === 403, `status=${r.status}`)

r = await call('GET', '/api/admin/staff', { token })
const doctorRow = (r.json?.data || []).find(u => u.realName === '李护士')
check('医护人员列表包含个人二维码（含令牌）', !!doctorRow && !!doctorRow.qrToken && String(doctorRow.qrContent || '').includes('/patient/register?staffId=' + doctorRow.id + '&t=' + doctorRow.qrToken), JSON.stringify(doctorRow))

// ---- 患者建档（由医护/管理员在后台建档，不涉及患者扫码） ----
r = await call('POST', '/api/patients', { token, body: { name: '管理端验收患者', gender: 'M', age: 55, phone: PHONE, inpatientNo: INPATIENT, address: '重庆市验收路1号', familyName: '验收家属', familyRelation: '子女', familyPhone: FAMILY_PHONE, doctorId: doctorRow?.id } })
const pid = r.json?.data?.id
check('后台患者建档成功（含家属信息）', r.json?.code === 0 && !!pid, JSON.stringify(r.json))

r = await call('GET', `/api/patients/${pid}`, { token })
const d = r.json?.data
check('患者档案保存基本信息与家属信息', d?.name === '管理端验收患者' && d?.address === '重庆市验收路1号' && d?.familyName === '验收家属' && d?.familyRelation === '子女' && d?.familyPhone === FAMILY_PHONE, JSON.stringify({ address: d?.address, familyName: d?.familyName, familyRelation: d?.familyRelation, familyPhone: d?.familyPhone }))
check('患者档案展示科室与主管医护名称', d?.deptName === '肠外科' && d?.doctorName === '李护士', JSON.stringify({ deptName: d?.deptName, doctorName: d?.doctorName }))

// ---- 患者档案编辑 ----
r = await call('PUT', `/api/patients/${pid}`, { token, body: { name: '管理端验收患者', gender: 'M', age: 56, phone: PHONE, inpatientNo: INPATIENT, address: '重庆市验收路2号', familyName: '验收家属2', familyRelation: '配偶', familyPhone: FAMILY_PHONE } })
check('可编辑患者基本与家属信息', r.json?.code === 0 && r.json?.data?.age === 56 && r.json?.data?.address === '重庆市验收路2号' && r.json?.data?.familyRelation === '配偶' && r.json?.data?.familyName === '验收家属2', JSON.stringify(r.json))

const seededId = sql('select id from pat_patient where user_id is not null limit 1').trim()
r = await call('PUT', `/api/patients/${seededId}`, { token, body: { phone: '13999990009' } })
check('已开通账号患者不可修改手机号', !!seededId && r.status === 400 && /不可修改手机号/.test(r.json?.message || ''), JSON.stringify(r.json))

const pLogin = await login('13800001111', '123456')
r = await call('PUT', `/api/patients/${pid}`, { token: pLogin.json?.data?.token, body: { familyName: '患者自行修改', familyPhone: FAMILY_PHONE } })
check('患者账号不可编辑患者档案（403）', r.status === 403, `status=${r.status}`)

// ---- 权限 ----
r = await call('POST', '/api/admin/hospitals', { body: { name: '验收医院B' } })
check('未登录不可新增医院（401）', r.status === 401, `status=${r.status}`)

cleanup()
done()
