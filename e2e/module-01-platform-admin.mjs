// 模块一 platform-admin 验收脚本
import { call, check, done, login, sql } from './lib.mjs'

// 清理上次运行残留，保证脚本可重复执行
function cleanup() {
  sql(`delete from sys_user where username like 'm01_staff%'`)
  sql(`delete from sys_dict_item where label like '验收%'`)
  sql(`delete from sys_operation_log where target like '%模块一验收%' or target like '%m01_staff%'`)
}

const ADMIN = { username: 'admin', password: '123456' }
cleanup()
const TEST_USER = 'm01_staff'
const TEST_STAFF_NO = 'M01-STAFF-001'

// 1. 健康检查与未登录拦截
let r = await call('GET', '/api/health')
check('健康检查返回 UP', r.json?.data?.status === 'UP')

r = await call('GET', '/api/admin/users')
check('未登录访问管理接口返回 401', r.status === 401 && r.json?.code === 401, JSON.stringify(r.json))

// 2. 登录
r = await login('admin', 'wrong-pass')
check('错误密码拒绝登录', r.status === 400 && r.json?.message === '账号或密码错误', JSON.stringify(r.json))

r = await login(ADMIN.username, ADMIN.password)
check('科室负责人 admin 登录成功', r.json?.code === 0 && r.json?.data?.user?.role === 'HEAD', JSON.stringify(r.json))
const token = r.json.data.token

r = await call('GET', '/api/auth/me', { token })
check('携带 token 获取当前用户', r.json?.data?.username === 'admin')

// 3. 预置医院与科室
r = await call('GET', '/api/admin/hospitals', { token })
check('预置医院存在且含重庆医科大学附属第一医院', (r.json?.data || []).some(h => h.name === '重庆医科大学附属第一医院'), JSON.stringify(r.json?.data))
const hospitalId = r.json.data[0].id

r = await call('GET', '/api/admin/departments', { token })
check('预置科室存在且含肠外科', (r.json?.data || []).some(d => d.name === '肠外科' && d.hospitalId === hospitalId), JSON.stringify(r.json?.data))
const deptId = r.json.data[0].id

r = await call('PUT', `/api/admin/hospitals/${hospitalId}`, { token, body: { name: '重庆医科大学附属第一医院', level: '三级甲等', address: '重庆市渝中区袁家岗友谊路1号', phone: '023-68813333' } })
check('医院基本信息可编辑', r.json?.code === 0 && r.json?.data?.level === '三级甲等', JSON.stringify(r.json))

// 4. 用户新增校验
r = await call('POST', '/api/admin/users', { token, body: { username: TEST_USER, realName: '模块一验收医护', deptId } })
check('未选角色不允许保存', r.status === 400 && r.json?.message === '角色必选', JSON.stringify(r.json))

r = await call('POST', '/api/admin/users', { token, body: { username: TEST_USER, realName: '模块一验收医护', role: 'STAFF' } })
check('未选科室不允许保存', r.status === 400 && r.json?.message === '所属科室必选', JSON.stringify(r.json))

r = await call('POST', '/api/admin/users', { token, body: { username: TEST_USER, realName: '模块一验收医护', role: 'STAFF', deptId, staffNo: TEST_STAFF_NO, phone: '13900000001', title: '责任护士' } })
check('新增医护成功且初始密码待修改', r.json?.code === 0 && r.json?.data?.mustChangePwd === true, JSON.stringify(r.json))
const userId = r.json?.data?.id

r = await call('POST', '/api/admin/users', { token, body: { username: TEST_USER, realName: '重复账号', role: 'STAFF', deptId } })
check('账号重复被拒绝', r.status === 400 && r.json?.message === '账号已存在', JSON.stringify(r.json))

r = await call('POST', '/api/admin/users', { token, body: { username: TEST_USER + '_2', realName: '重复工号', role: 'STAFF', deptId, staffNo: TEST_STAFF_NO } })
check('工号重复被拒绝', r.status === 400 && r.json?.message === '工号已存在', JSON.stringify(r.json))

r = await call('GET', `/api/admin/users?keyword=${encodeURIComponent('验收医护')}&role=STAFF&status=ACTIVE`, { token })
check('按姓名/角色/状态查询用户', (r.json?.data || []).some(u => u.id === userId), JSON.stringify(r.json?.data))

// 5. 新用户首次登录与越权
r = await login(TEST_USER, '123456')
check('新用户用初始密码 123456 登录成功且须改密', r.json?.code === 0 && r.json?.data?.user?.mustChangePwd === true, JSON.stringify(r.json))
const staffToken = r.json.data.token

r = await call('GET', '/api/admin/users', { token: staffToken })
check('非科室负责人访问管理接口返回 403', r.status === 403 && r.json?.code === 403, JSON.stringify(r.json))

// 6. 改密、重置密码与启停
r = await call('POST', '/api/auth/change-password', { token: staffToken, body: { oldPassword: '123456', newPassword: 'm01Pass123' } })
check('用户修改密码成功', r.json?.code === 0, JSON.stringify(r.json))
r = await login(TEST_USER, 'm01Pass123')
check('新密码可登录且不再要求改密', r.json?.code === 0 && r.json?.data?.user?.mustChangePwd === false, JSON.stringify(r.json))
let staffToken2 = r.json.data.token

r = await call('POST', `/api/admin/users/${userId}/reset-password`, { token })
check('重置密码成功', r.json?.code === 0, JSON.stringify(r.json))
r = await login(TEST_USER, '123456')
check('重置后恢复初始密码 123456 且须改密', r.json?.code === 0 && r.json?.data?.user?.mustChangePwd === true, JSON.stringify(r.json))
staffToken2 = r.json.data.token

r = await call('POST', `/api/admin/users/${userId}/toggle`, { token })
check('停用账号成功', r.json?.code === 0, JSON.stringify(r.json))
r = await login(TEST_USER, '123456')
check('停用账号不可登录', r.status === 400 && r.json?.message === '账号已停用', JSON.stringify(r.json))
r = await call('GET', '/api/auth/me', { token: staffToken2 })
check('停用账号的旧 token 失效', r.status === 401, JSON.stringify(r.json))
r = await call('POST', `/api/admin/users/${userId}/toggle`, { token })
check('重新启用账号成功', r.json?.code === 0, JSON.stringify(r.json))

r = await call('POST', '/api/admin/users/1/toggle', { token })
check('不能停用当前登录账号', r.status === 400 && r.json?.message === '不能停用当前登录账号', JSON.stringify(r.json))

// 7. 字典管理：查询、停用、删除保护
r = await call('GET', '/api/admin/dicts?type=gender', { token })
check('字典查询返回性别两项', r.json?.data?.length === 2, JSON.stringify(r.json?.data))

r = await call('POST', '/api/admin/dicts', { token, body: { type: 'gender', label: '验收男', value: 'M', sort: 98 } })
const refDictId = r.json?.data?.id
check('新增字典项成功', r.json?.code === 0 && refDictId, JSON.stringify(r.json))
r = await call('DELETE', `/api/admin/dicts/${refDictId}`, { token })
check('已被引用的字典项不可删除', r.status === 400 && /已被引用/.test(r.json?.message || ''), JSON.stringify(r.json))

r = await call('POST', '/api/admin/dicts', { token, body: { type: 'gender', label: '验收停用项', value: 'ZZ', sort: 99, enabled: false } })
const disabledDictId = r.json?.data?.id
r = await call('DELETE', `/api/admin/dicts/${disabledDictId}`, { token })
check('已停用字典项不可删除', r.status === 400 && /已停用/.test(r.json?.message || ''), JSON.stringify(r.json))

r = await call('POST', '/api/admin/dicts', { token, body: { type: 'gender', label: '验收临时项', value: 'ZZ2', sort: 99 } })
const tmpDictId = r.json?.data?.id
r = await call('DELETE', `/api/admin/dicts/${tmpDictId}`, { token })
check('未被引用的启用字典项可删除', r.json?.code === 0, JSON.stringify(r.json))

// 8. 操作日志检索（只读）
r = await call('GET', '/api/admin/logs?userName=admin&type=LOGIN', { token })
check('按操作人与类型检索登录日志', (r.json?.data || []).some(l => l.type === 'LOGIN' && l.userName === 'admin'), JSON.stringify(r.json?.data));

r = await call('DELETE', '/api/admin/logs/1', { token })
check('操作日志不提供删除能力', r.status === 404 || r.status === 405, `status=${r.status}`)
console.log(`\n测试数据: userId=${userId}, refDictId=${refDictId}, disabledDictId=${disabledDictId}`)
cleanup()
done()
