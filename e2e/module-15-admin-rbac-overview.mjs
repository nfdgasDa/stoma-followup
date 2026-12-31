// 模块十五 管理端完善（二）：角色与权限矩阵、登录失败锁定与解锁、管理端统计概览、评分规则与映射、脱敏与停用校验
import { call, check, done, login, sql } from './lib.mjs'

const LOCK_USER = 'm15_lock_user'
const PASS = '123456'
const PASS_NEW = 'abc12345'

function cleanup() {
  sql(`delete from sys_user where username='${LOCK_USER}'`)
  sql(`delete from sys_role_permission where perm_code='scale:manage' and role='DOCTOR' and id not in (select id from (select id from sys_role_permission) t)`)
  sql(`delete from sys_operation_log where target like '%m15%' or target like '%角色:%'`)
}
cleanup()

const admin = await login('admin', PASS)
const token = admin.json?.data?.token
check('科室负责人登录成功并返回全部权限', admin.json?.code === 0 && (admin.json?.data?.user?.permissions || []).includes('role:manage') && admin.json?.data?.user?.permissions?.length >= 20, `count=${admin.json?.data?.user?.permissions?.length}`)

// ---- 角色与权限矩阵 ----
let r = await call('GET', '/api/admin/roles', { token })
const data = r.json?.data
const doctorRole = data?.roles?.find(x => x.role === 'DOCTOR')
const headRole = data?.roles?.find(x => x.role === 'HEAD')
check('角色列表含科室负责人/医护/患者及成员数', data?.roles?.length === 3 && headRole?.permissions?.includes('system') && typeof doctorRole?.memberCount === 'number', JSON.stringify(data?.roles?.map(x => [x.role, x.memberCount])))
check('权限目录含菜单与操作权限', (data?.catalog?.menus || []).some(m => m.code === 'system') && (data?.catalog?.ops || []).some(o => o.code === 'role:manage'), JSON.stringify(data?.catalog?.menus?.length))

const doc = await login('doctor1', PASS)
const docToken = doc.json?.data?.token
check('医护登录返回权限但不含系统管理', Array.isArray(doc.json?.data?.user?.permissions) && !doc.json?.data?.user?.permissions.includes('system'), JSON.stringify(doc.json?.data?.user?.permissions))

r = await call('GET', '/api/admin/roles', { token: docToken })
check('普通医护访问角色权限接口返回 403', r.status === 403, `status=${r.status}`)

r = await call('PUT', '/api/admin/roles/HEAD', { token, body: { permissions: ['dashboard'] } })
check('科室负责人不可取消自身管理入口', r.status === 400 && /必须保留/.test(r.json?.message || ''), JSON.stringify(r.json))

// 默认医护不可维护量表
r = await call('PUT', '/api/admin/rules', { token: docToken, body: { passRate: 0.8, warnRate: 0.6 } })
check('医护默认无评分规则维护权限（403）', r.status === 403, `status=${r.status}`)

const beforePerms = [...(doctorRole?.permissions || [])]
r = await call('PUT', '/api/admin/roles/DOCTOR', { token, body: { permissions: [...beforePerms, 'scale:manage'] } })
check('为医护角色授予量表维护权限成功', r.json?.code === 0 && (r.json?.data?.roles?.find(x => x.role === 'DOCTOR')?.permissions || []).includes('scale:manage'), JSON.stringify(r.json?.message))

r = await call('PUT', '/api/admin/rules', { token: docToken, body: { passRate: 0.8, warnRate: 0.6 } })
check('授权后医护可调用评分规则接口', r.json?.code === 0, JSON.stringify(r.json))

r = await call('PUT', '/api/admin/roles/DOCTOR', { token, body: { permissions: beforePerms } })
check('收回权限后恢复原状', r.json?.code === 0 && !(r.json?.data?.roles?.find(x => x.role === 'DOCTOR')?.permissions || []).includes('scale:manage'), JSON.stringify(r.json?.message))

r = await call('PUT', '/api/admin/rules', { token: docToken, body: { passRate: 0.8, warnRate: 0.6 } })
check('收回权限后医护再次调用被拒绝（403）', r.status === 403, `status=${r.status}`)

// ---- 登录失败锁定与管理员解锁 ----
r = await call('POST', '/api/admin/users', { token, body: { username: LOCK_USER, realName: '锁定验收用户', role: 'DOCTOR', deptId: 1 } })
const lockUid = r.json?.data?.id
check('新增锁定验收用户', r.json?.code === 0 && !!lockUid, JSON.stringify(r.json?.message))

for (let i = 0; i < 4; i++) await login(LOCK_USER, 'wrong-pass')
r = await login(LOCK_USER, 'wrong-pass')
check('连续第 5 次密码错误触发锁定', r.status === 400 && /锁定/.test(r.json?.message || ''), JSON.stringify(r.json))

r = await login(LOCK_USER, PASS)
check('锁定期间正确密码也被拒绝', r.status === 400 && /锁定/.test(r.json?.message || ''), JSON.stringify(r.json))

r = await call('GET', '/api/admin/users?keyword=m15_lock', { token })
check('用户列表标记锁定状态', (r.json?.data || []).some(u => u.id === lockUid && u.locked === true), JSON.stringify(r.json?.data))

r = await call('POST', `/api/admin/users/${lockUid}/unlock`, { token: docToken })
check('普通医护不可解锁账号（403）', r.status === 403, `status=${r.status}`)

r = await call('POST', `/api/admin/users/${lockUid}/unlock`, { token })
check('管理员解锁成功', r.json?.code === 0, JSON.stringify(r.json))

r = await login(LOCK_USER, PASS)
check('解锁后可正常登录', r.json?.code === 0 && r.json?.data?.token, JSON.stringify(r.json?.message))

// ---- 管理端统计概览 ----
r = await call('GET', '/api/admin/overview', { token })
const ov = r.json?.data
check('统计概览返回 6 项核心指标', r.json?.code === 0 && typeof ov?.totalPatients === 'number' && typeof ov?.newThisMonth === 'number' && typeof ov?.bindRate === 'number' && typeof ov?.pendingWarnings === 'number' && 'satisfactionAvg' in (ov || {}) && typeof ov?.monthFollowups === 'number', JSON.stringify(ov && { total: ov.totalPatients, bind: ov.bindRate }))
check('统计概览含五个时点完成率', (ov?.timepoints || []).map(t => t.timepoint).join(',') === 'D0,D7,D30,D90,D180' && ov.timepoints.every(t => typeof t.total === 'number' && typeof t.done === 'number'), JSON.stringify(ov?.timepoints))
check('统计概览含近 6 个月趋势与医护完成情况', (ov?.trend || []).length === 6 && Array.isArray(ov?.staffStats) && !!ov?.today, JSON.stringify(ov?.trend?.length))

r = await call('GET', '/api/admin/overview', { token: docToken })
check('普通医护访问管理端概览返回 403', r.status === 403, `status=${r.status}`)

// ---- 评分规则与映射 ----
r = await call('GET', '/api/admin/rules', { token })
const rules = r.json?.data
check('评分规则返回默认达标线 0.8 与预警阈值 0.6', rules?.passRate === 0.8 && rules?.warnRate === 0.6, JSON.stringify({ pass: rules?.passRate, warn: rules?.warnRate }))
check('时点—量表映射覆盖 D0~D180 且含预警症状清单', (rules?.mappings || []).length === 5 && rules.mappings.every(m => m.scaleName && m.code === 'SCALE_' + m.timepoint) && rules.mappings.some(m => (m.warningSymptoms || []).length > 0), JSON.stringify(rules?.mappings?.map(m => [m.timepoint, m.warningSymptoms?.length])))

r = await call('PUT', '/api/admin/rules', { token, body: { passRate: 0.6, warnRate: 0.7 } })
check('预警阈值不得高于达标线', r.status === 400 && /小于达标线/.test(r.json?.message || ''), JSON.stringify(r.json))

r = await call('PUT', '/api/admin/rules', { token, body: { passRate: 0.85, warnRate: 0.65 } })
check('修改评分规则成功', r.json?.code === 0 && r.json?.data?.passRate === 0.85 && r.json?.data?.warnRate === 0.65, JSON.stringify(r.json?.data && { pass: r.json.data.passRate }))

r = await call('PUT', '/api/admin/rules', { token, body: { passRate: 0.8, warnRate: 0.6 } })
check('评分规则恢复默认', r.json?.code === 0 && r.json?.data?.passRate === 0.8 && r.json?.data?.warnRate === 0.6, JSON.stringify(r.json?.message))

// ---- 脱敏与停用校验 ----
r = await call('GET', '/api/admin/users', { token })
const masked = (r.json?.data || []).filter(u => u.phone)
check('管理端列表手机号默认脱敏', masked.length > 0 && masked.every(u => /^\d{3}\*{4}\d{4}$/.test(u.phone)), JSON.stringify(masked.map(u => u.phone)))

r = await call('GET', '/api/admin/hospitals', { token })
const hospId = (r.json?.data || []).find(h => h.name === '重庆医科大学附属第一医院')?.id
r = await call('PUT', `/api/admin/hospitals/${hospId}`, { token, body: { name: '重庆医科大学附属第一医院', status: 'DISABLED' } })
check('存在下属科室的医院不可停用', r.status === 400 && /不可停用/.test(r.json?.message || ''), JSON.stringify(r.json))

r = await call('GET', '/api/admin/departments', { token })
const deptId = (r.json?.data || []).find(d => d.name === '肠外科')?.id
r = await call('PUT', `/api/admin/departments/${deptId}`, { token, body: { status: 'DISABLED' } })
check('存在在职医护或在管患者的科室不可停用', r.status === 400 && /不可停用/.test(r.json?.message || ''), JSON.stringify(r.json))

cleanup()
done()
