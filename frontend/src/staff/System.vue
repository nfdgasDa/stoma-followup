<template>
  <div class="page">
    <div class="page-title">管理中心 <span class="muted" style="font-weight:400">（仅科室负责人可操作，越权访问将返回 403 并记入日志）</span></div>
    <div class="card">
      <el-tabs v-model="tab" @tab-change="onTab">
        <!-- 用户管理 -->
        <el-tab-pane label="用户管理" name="users">
          <div class="flex gap8 mb12">
            <el-input v-model="uFilter.keyword" placeholder="姓名 / 账号" clearable size="small" style="width:180px" @keyup.enter="loadUsers" />
            <el-select v-model="uFilter.role" placeholder="角色" clearable size="small" style="width:130px" @change="loadUsers">
              <el-option label="科室负责人" value="HEAD" /><el-option label="医护" value="DOCTOR" /><el-option label="医护(STAFF)" value="STAFF" /><el-option label="患者" value="PATIENT" />
            </el-select>
            <el-select v-model="uFilter.status" placeholder="状态" clearable size="small" style="width:100px" @change="loadUsers">
              <el-option label="启用" value="ACTIVE" /><el-option label="停用" value="DISABLED" />
            </el-select>
            <el-button size="small" @click="loadUsers">查询</el-button>
            <span class="grow" />
            <el-button type="primary" size="small" @click="openUser()">新增用户</el-button>
          </div>
          <el-table :data="users" size="small" v-loading="loading">
            <el-table-column prop="username" label="账号" width="120" />
            <el-table-column prop="realName" label="姓名" width="100" />
            <el-table-column label="角色" width="100"><template #default="{ row }">{{ roleLabel(row.role) }}</template></el-table-column>
            <el-table-column label="科室" width="110"><template #default="{ row }">{{ row.deptName || '-' }}</template></el-table-column>
            <el-table-column prop="staffNo" label="工号" width="80" />
            <el-table-column prop="title" label="职称" width="110" />
            <el-table-column prop="phone" label="手机号" width="120" />
            <el-table-column label="状态" width="120">
              <template #default="{ row }">
                <el-tag size="small" :type="row.status === 'ACTIVE' ? 'success' : 'danger'">{{ row.status === 'ACTIVE' ? '启用' : '停用' }}</el-tag>
                <el-tag v-if="row.locked" size="small" type="warning" style="margin-left:4px">锁定</el-tag>
              </template>
            </el-table-column>
            <el-table-column label="操作" width="270">
              <template #default="{ row }">
                <el-button link type="primary" @click="openUser(row)">编辑</el-button>
                <el-button link type="warning" @click="resetPwd(row)">重置密码</el-button>
                <el-button v-if="row.locked" link type="success" @click="unlockUser(row)">解锁</el-button>
                <el-button link :type="row.status === 'ACTIVE' ? 'danger' : 'success'" @click="toggleUser(row)">{{ row.status === 'ACTIVE' ? '停用' : '启用' }}</el-button>
              </template>
            </el-table-column>
          </el-table>
        </el-tab-pane>

        <!-- 角色与权限 -->
        <el-tab-pane label="角色与权限" name="roles">
          <div v-loading="rolesLoading" class="roles-wrap">
            <div class="roles-left">
              <div v-for="r in rolesData.roles" :key="r.role" class="role-card" :class="{ active: r.role === selectedRole }" @click="selectRole(r)">
                <div class="role-name">{{ r.label }}</div>
                <div class="muted">{{ r.memberCount }} 人 · {{ r.permissions.length }} 项权限</div>
              </div>
              <div class="muted mt12" style="line-height:1.7">菜单权限决定侧栏可见项，操作权限决定配置与维护按钮是否可用；修改后写操作日志，已登录用户下次请求按新权限校验。科室负责人默认拥有全部权限且不可取消。</div>
            </div>
            <div class="roles-right">
              <div class="flex mb12">
                <b class="grow">{{ roleLabel(selectedRole) }} · 权限矩阵</b>
                <el-button v-if="selectedRole !== 'HEAD'" type="primary" size="small" :loading="roleSaving" @click="saveRole">保存权限</el-button>
                <span v-else class="muted">科室负责人固定全部权限</span>
              </div>
              <div class="perm-title">菜单权限</div>
              <el-checkbox-group v-model="rolePerms" :disabled="selectedRole === 'HEAD'">
                <el-checkbox v-for="m in rolesData.catalog.menus" :key="m.code" :value="m.code" :label="m.code">{{ m.label }}</el-checkbox>
              </el-checkbox-group>
              <div class="perm-title">操作权限</div>
              <el-checkbox-group v-model="rolePerms" :disabled="selectedRole === 'HEAD'">
                <el-checkbox v-for="o in rolesData.catalog.ops" :key="o.code" :value="o.code" :label="o.code">{{ o.label }}</el-checkbox>
              </el-checkbox-group>
            </div>
          </div>
        </el-tab-pane>

        <!-- 医护人员管理 -->
        <el-tab-pane label="医护人员管理" name="staff">
          <div class="flex gap8 mb12">
            <el-input v-model="sKeyword" placeholder="姓名 / 账号 / 工号" clearable size="small" style="width:200px" />
            <el-select v-model="sStatus" placeholder="状态" clearable size="small" style="width:100px">
              <el-option label="启用" value="ACTIVE" /><el-option label="停用" value="DISABLED" />
            </el-select>
            <span class="grow" />
            <el-button type="primary" size="small" @click="openUser()">新增医护人员</el-button>
          </div>
          <el-table :data="staffFiltered" size="small" v-loading="staffLoading">
            <el-table-column prop="username" label="账号" width="110" />
            <el-table-column prop="realName" label="姓名" width="90" />
            <el-table-column label="角色" width="100"><template #default="{ row }">{{ roleLabel(row.role) }}</template></el-table-column>
            <el-table-column label="科室" width="100"><template #default="{ row }">{{ row.deptName || '-' }}</template></el-table-column>
            <el-table-column prop="title" label="职称" width="110" />
            <el-table-column prop="staffNo" label="工号" width="80" />
            <el-table-column prop="phone" label="手机号" width="120" />
            <el-table-column label="状态" width="120">
              <template #default="{ row }">
                <el-tag size="small" :type="row.status === 'ACTIVE' ? 'success' : 'danger'">{{ row.status === 'ACTIVE' ? '启用' : '停用' }}</el-tag>
                <el-tag v-if="row.locked" size="small" type="warning" style="margin-left:4px">锁定</el-tag>
              </template>
            </el-table-column>
            <el-table-column label="操作" width="290">
              <template #default="{ row }">
                <el-button link type="primary" @click="openUser(row)">编辑</el-button>
                <el-button link type="warning" @click="resetPwd(row)">重置密码</el-button>
                <el-button v-if="row.locked" link type="success" @click="unlockUser(row)">解锁</el-button>
                <el-button link :type="row.status === 'ACTIVE' ? 'danger' : 'success'" @click="toggleStaff(row)">{{ row.status === 'ACTIVE' ? '停用' : '启用' }}</el-button>
              </template>
            </el-table-column>
          </el-table>
        </el-tab-pane>

        <!-- 医院管理 -->
        <el-tab-pane label="医院管理" name="hospitals">
          <div class="flex gap8 mb12">
            <span class="muted">共 {{ hospitals.length }} 家医院</span>
            <span class="grow" />
            <el-button type="primary" size="small" @click="openHospital()">新增医院</el-button>
          </div>
          <el-table :data="hospitals" size="small" v-loading="orgLoading">
            <el-table-column prop="id" label="ID" width="60" />
            <el-table-column prop="name" label="医院名称" min-width="200" />
            <el-table-column prop="level" label="等级" width="110" />
            <el-table-column prop="address" label="地址" min-width="200" />
            <el-table-column prop="phone" label="联系电话" width="130" />
            <el-table-column label="操作" width="90">
              <template #default="{ row }"><el-button link type="primary" @click="openHospital(row)">编辑</el-button></template>
            </el-table-column>
          </el-table>
        </el-tab-pane>

        <!-- 科室管理 -->
        <el-tab-pane label="科室管理" name="depts">
          <div class="flex gap8 mb12">
            <span class="muted">共 {{ depts.length }} 个科室</span>
            <span class="grow" />
            <el-button type="primary" size="small" @click="openDept()">新增科室</el-button>
          </div>
          <el-table :data="depts" size="small" v-loading="orgLoading">
            <el-table-column prop="id" label="ID" width="60" />
            <el-table-column label="所属医院" width="190"><template #default="{ row }">{{ hospitalName(row.hospitalId) }}</template></el-table-column>
            <el-table-column prop="name" label="科室名称" width="150" />
            <el-table-column prop="intro" label="科室简介" min-width="200" />
            <el-table-column label="状态" width="80">
              <template #default="{ row }"><el-tag size="small" :type="row.status === 'ACTIVE' ? 'success' : 'danger'">{{ row.status === 'ACTIVE' ? '启用' : '停用' }}</el-tag></template>
            </el-table-column>
            <el-table-column label="操作" width="130">
              <template #default="{ row }">
                <el-button link type="primary" @click="openDept(row)">编辑</el-button>
                <el-button link :type="row.status === 'ACTIVE' ? 'warning' : 'success'" @click="toggleDept(row)">{{ row.status === 'ACTIVE' ? '停用' : '启用' }}</el-button>
              </template>
            </el-table-column>
          </el-table>
        </el-tab-pane>

        <!-- 数据字典 -->
        <el-tab-pane label="数据字典" name="dicts">
          <div class="flex gap8 mb12">
            <el-select v-model="dictType" placeholder="按类型筛选" clearable size="small" style="width:180px" @change="loadDicts">
              <el-option v-for="t in dictTypes" :key="t" :label="t" :value="t" />
            </el-select>
            <el-input v-model="dictForm.type" placeholder="类型" size="small" style="width:130px" />
            <el-input v-model="dictForm.label" placeholder="标签" size="small" style="width:130px" />
            <el-input v-model="dictForm.value" placeholder="值" size="small" style="width:130px" />
            <el-input-number v-model="dictForm.sort" size="small" :min="1" controls-position="right" style="width:90px" />
            <el-button type="primary" size="small" @click="addDict">新增字典项</el-button>
          </div>
          <el-table :data="dicts" size="small">
            <el-table-column prop="type" label="类型" width="130" />
            <el-table-column prop="label" label="标签" width="160" />
            <el-table-column prop="value" label="值" width="140" />
            <el-table-column prop="sort" label="排序" width="70" />
            <el-table-column label="启用" width="80">
              <template #default="{ row }"><el-switch :model-value="row.enabled" @change="v => toggleDict(row, v)" /></template>
            </el-table-column>
            <el-table-column label="操作" width="90">
              <template #default="{ row }"><span class="muted">停用代替删除</span></template>
            </el-table-column>
          </el-table>
        </el-tab-pane>

        <!-- 操作日志 -->
        <el-tab-pane label="操作日志" name="logs">
          <div class="flex gap8 mb12">
            <el-input v-model="logFilter.userName" placeholder="操作人" clearable size="small" style="width:140px" />
            <el-input v-model="logFilter.type" placeholder="操作类型，如 LOGIN" clearable size="small" style="width:160px" />
            <el-date-picker v-model="logRange" type="daterange" value-format="YYYY-MM-DD" size="small" start-placeholder="开始" end-placeholder="结束" />
            <el-button size="small" @click="loadLogs">查询</el-button>
            <span class="muted">{{ logs.length }} 条（只读）</span>
          </div>
          <el-table :data="logs" size="small" max-height="520">
            <el-table-column label="时间" width="150"><template #default="{ row }">{{ fmtDate(row.createdAt) }}</template></el-table-column>
            <el-table-column prop="userName" label="操作人" width="100" />
            <el-table-column prop="type" label="类型" width="130" />
            <el-table-column prop="target" label="对象" />
            <el-table-column prop="result" label="结果" width="180" />
            <el-table-column prop="ip" label="IP" width="120" />
            <el-table-column label="操作" width="70">
              <template #default="{ row }"><el-button link type="primary" @click="logDetail = row">详情</el-button></template>
            </el-table-column>
          </el-table>
        </el-tab-pane>
      </el-tabs>
    </div>

    <!-- 日志详情 -->
    <el-dialog v-model="logDlg" title="操作日志详情" width="480px">
      <el-descriptions v-if="logDetail" :column="1" size="small" border>
        <el-descriptions-item label="日志编号">{{ logDetail.id }}</el-descriptions-item>
        <el-descriptions-item label="时间">{{ fmtDate(logDetail.createdAt) }}</el-descriptions-item>
        <el-descriptions-item label="操作人">{{ logDetail.userName || '—' }}</el-descriptions-item>
        <el-descriptions-item label="类型">{{ logDetail.type }}</el-descriptions-item>
        <el-descriptions-item label="对象">{{ logDetail.target || '—' }}</el-descriptions-item>
        <el-descriptions-item label="结果">{{ logDetail.result || '—' }}</el-descriptions-item>
        <el-descriptions-item label="IP">{{ logDetail.ip || '—' }}</el-descriptions-item>
      </el-descriptions>
      <template #footer><el-button @click="logDlg = false">关闭</el-button></template>
    </el-dialog>

    <!-- 用户/医护 新增编辑 -->
    <el-dialog v-model="uDlg" :title="uForm.id ? '编辑人员信息' : '新增人员'" width="500px">
      <el-form label-width="80px" size="small">
        <el-form-item label="账号" required><el-input v-model="uForm.username" :disabled="!!uForm.id" placeholder="登录账号（手机号/工号）" /></el-form-item>
        <el-form-item label="姓名" required><el-input v-model="uForm.realName" /></el-form-item>
        <el-form-item label="角色" required>
          <el-select v-model="uForm.role" style="width:100%"><el-option label="科室负责人" value="HEAD" /><el-option label="医护" value="DOCTOR" /></el-select>
        </el-form-item>
        <el-form-item label="所属科室" required>
          <el-select v-model="uForm.deptId" style="width:100%"><el-option v-for="d in depts" :key="d.id" :label="d.name" :value="d.id" /></el-select>
        </el-form-item>
        <el-form-item label="工号"><el-input v-model="uForm.staffNo" /></el-form-item>
        <el-form-item label="职称"><el-input v-model="uForm.title" placeholder="如 主管护师 / 造口治疗师" /></el-form-item>
        <el-form-item label="手机号"><el-input v-model="uForm.phone" maxlength="11" :placeholder="uForm.id ? `留空保持不变（当前 ${editingPhone || '未设置'}）` : '11 位手机号'" /></el-form-item>
        <div class="muted" v-if="!uForm.id">初始密码 123456，首次登录须修改密码</div>
      </el-form>
      <template #footer>
        <el-button @click="uDlg = false">取消</el-button>
        <el-button type="primary" @click="saveUser">保存</el-button>
      </template>
    </el-dialog>

    <!-- 医院 新增编辑 -->
    <el-dialog v-model="hDlg" :title="hForm.id ? '编辑医院' : '新增医院'" width="500px">
      <el-form label-width="80px" size="small">
        <el-form-item label="名称" required><el-input v-model="hForm.name" /></el-form-item>
        <el-form-item label="等级"><el-input v-model="hForm.level" placeholder="如 三级甲等" /></el-form-item>
        <el-form-item label="地址"><el-input v-model="hForm.address" /></el-form-item>
        <el-form-item label="电话"><el-input v-model="hForm.phone" /></el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="hDlg = false">取消</el-button>
        <el-button type="primary" @click="saveHospital">保存</el-button>
      </template>
    </el-dialog>

    <!-- 科室 新增编辑 -->
    <el-dialog v-model="dDlg" :title="dForm.id ? '编辑科室' : '新增科室'" width="500px">
      <el-form label-width="80px" size="small">
        <el-form-item label="所属医院" required>
          <el-select v-model="dForm.hospitalId" style="width:100%"><el-option v-for="h in hospitals" :key="h.id" :label="h.name" :value="h.id" /></el-select>
        </el-form-item>
        <el-form-item label="科室名称" required><el-input v-model="dForm.name" /></el-form-item>
        <el-form-item label="科室简介"><el-input v-model="dForm.intro" type="textarea" :rows="3" /></el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dDlg = false">取消</el-button>
        <el-button type="primary" @click="saveDept">保存</el-button>
      </template>
    </el-dialog>

  </div>
</template>

<script setup>
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { get, post, put, fmtDate } from '../api'

const route = useRoute()
const TABS = ['users', 'staff', 'hospitals', 'depts', 'roles', 'dicts', 'logs']
const tab = ref(TABS.includes(route.query.tab) ? route.query.tab : 'users')
const loading = ref(false)
const orgLoading = ref(false)
const staffLoading = ref(false)

// 用户
const users = ref([])
const uFilter = reactive({ keyword: '', role: '', status: '' })
const uDlg = ref(false)
const uForm = reactive({ id: null, username: '', realName: '', role: 'DOCTOR', deptId: null, staffNo: '', title: '', phone: '' })
const editingPhone = ref('')

// 角色与权限
const rolesLoading = ref(false)
const roleSaving = ref(false)
const rolesData = reactive({ roles: [], catalog: { menus: [], ops: [] } })
const selectedRole = ref('DOCTOR')
const rolePerms = ref([])
const logDlg = ref(false)
const logDetail = ref(null)

// 医护
const staff = ref([])
const sKeyword = ref('')
const sStatus = ref('')
const staffFiltered = computed(() => staff.value.filter(u => {
  const kw = sKeyword.value.trim()
  const hit = !kw || (u.realName || '').includes(kw) || (u.username || '').includes(kw) || (u.staffNo || '').includes(kw)
  const st = !sStatus.value || u.status === sStatus.value
  return hit && st
}))

// 医院/科室
const hospitals = ref([])
const depts = ref([])
const hDlg = ref(false)
const hForm = reactive({ id: null, name: '', level: '', address: '', phone: '' })
const dDlg = ref(false)
const dForm = reactive({ id: null, hospitalId: null, name: '', intro: '' })

// 字典/日志
const dicts = ref([])
const dictType = ref('')
const dictForm = reactive({ type: '', label: '', value: '', sort: 1 })
const logs = ref([])
const logFilter = reactive({ userName: '', type: '' })
const logRange = ref([])

const roleLabel = r => ({ HEAD: '科室负责人', DOCTOR: '医护', STAFF: '医护', PATIENT: '患者' }[r] || r)
const dictTypes = ['gender', 'stomaType', 'stomaNature', 'followupMode', 'problemType']
const hospitalName = id => hospitals.value.find(h => h.id === id)?.name || '—'

async function loadUsers() {
  loading.value = true
  try { users.value = await get('/api/admin/users', { keyword: uFilter.keyword || undefined, role: uFilter.role || undefined, status: uFilter.status || undefined }) } catch (e) { ElMessage.error(e.message) } finally { loading.value = false }
}
async function loadStaff() {
  staffLoading.value = true
  try { staff.value = await get('/api/admin/staff') } catch (e) { ElMessage.error(e.message) } finally { staffLoading.value = false }
}
function openUser(u) {
  editingPhone.value = u?.phone || ''
  Object.assign(uForm, u ? { id: u.id, username: u.username, realName: u.realName, role: u.role, deptId: u.deptId, staffNo: u.staffNo, title: u.title, phone: '' }
    : { id: null, username: '', realName: '', role: 'DOCTOR', deptId: depts.value[0]?.id || null, staffNo: '', title: '', phone: '' })
  uDlg.value = true
}
async function saveUser() {
  if (!uForm.id && (!uForm.username || !uForm.realName)) return ElMessage.warning('账号、姓名必填')
  if (!uForm.deptId) return ElMessage.warning('所属科室必选')
  try {
    if (uForm.id) await put(`/api/admin/users/${uForm.id}`, uForm)
    else await post('/api/admin/users', uForm)
    ElMessage.success('已保存')
    uDlg.value = false
    loadUsers(); loadStaff()
  } catch (e) { ElMessage.error(e.message) }
}
async function resetPwd(u) {
  try {
    await ElMessageBox.confirm(`重置 ${u.realName} 的密码为 123456？`, '提示', { type: 'warning' })
    await post(`/api/admin/users/${u.id}/reset-password`)
    ElMessage.success('已重置为 123456，首次登录须修改')
  } catch (e) { if (e !== 'cancel' && e?.message) ElMessage.error(e.message) }
}
async function toggleUser(u) {
  try { await post(`/api/admin/users/${u.id}/toggle`); ElMessage.success(u.status === 'ACTIVE' ? '已停用' : '已启用'); loadUsers() } catch (e) { ElMessage.error(e.message) }
}
async function unlockUser(u) {
  try { await post(`/api/admin/users/${u.id}/unlock`); ElMessage.success('已解锁'); loadUsers(); loadStaff() } catch (e) { ElMessage.error(e.message) }
}
async function loadRoles() {
  rolesLoading.value = true
  try {
    const d = await get('/api/admin/roles')
    rolesData.roles = d.roles; rolesData.catalog = d.catalog
    const cur = rolesData.roles.find(r => r.role === selectedRole.value) || rolesData.roles[1] || rolesData.roles[0]
    if (cur) selectRole(cur)
  } catch (e) { ElMessage.error(e.message) } finally { rolesLoading.value = false }
}
function selectRole(r) { selectedRole.value = r.role; rolePerms.value = [...(r.permissions || [])] }
async function saveRole() {
  roleSaving.value = true
  try {
    await put(`/api/admin/roles/${selectedRole.value}`, { permissions: rolePerms.value })
    ElMessage.success('权限已保存，即时生效')
    await loadRoles()
  } catch (e) { ElMessage.error(e.message) } finally { roleSaving.value = false }
}
async function toggleStaff(u) {
  try { await post(`/api/admin/users/${u.id}/toggle`); ElMessage.success(u.status === 'ACTIVE' ? '已停用' : '已启用'); loadStaff(); loadUsers() } catch (e) { ElMessage.error(e.message) }
}
async function loadOrg() {
  orgLoading.value = true
  try {
    hospitals.value = await get('/api/admin/hospitals')
    depts.value = await get('/api/admin/departments')
  } catch (e) { ElMessage.error(e.message) } finally { orgLoading.value = false }
}
function openHospital(h) {
  Object.assign(hForm, h ? { id: h.id, name: h.name, level: h.level, address: h.address, phone: h.phone } : { id: null, name: '', level: '', address: '', phone: '' })
  hDlg.value = true
}
async function saveHospital() {
  if (!hForm.name) return ElMessage.warning('医院名称必填')
  try {
    if (hForm.id) await put(`/api/admin/hospitals/${hForm.id}`, hForm)
    else await post('/api/admin/hospitals', hForm)
    ElMessage.success('已保存')
    hDlg.value = false
    loadOrg()
  } catch (e) { ElMessage.error(e.message) }
}
function openDept(d) {
  Object.assign(dForm, d ? { id: d.id, hospitalId: d.hospitalId, name: d.name, intro: d.intro } : { id: null, hospitalId: hospitals.value[0]?.id || null, name: '', intro: '' })
  dDlg.value = true
}
async function saveDept() {
  if (!dForm.name) return ElMessage.warning('科室名称必填')
  try {
    if (dForm.id) await put(`/api/admin/departments/${dForm.id}`, dForm)
    else await post('/api/admin/departments', { ...dForm, status: 'ACTIVE' })
    ElMessage.success('已保存')
    dDlg.value = false
    loadOrg()
  } catch (e) { ElMessage.error(e.message) }
}
async function toggleDept(d) {
  try {
    await put(`/api/admin/departments/${d.id}`, { status: d.status === 'ACTIVE' ? 'DISABLED' : 'ACTIVE' })
    ElMessage.success(d.status === 'ACTIVE' ? '已停用' : '已启用')
    loadOrg()
  } catch (e) { ElMessage.error(e.message) }
}

async function loadDicts() {
  try { dicts.value = await get('/api/admin/dicts', { type: dictType.value || undefined }) } catch (e) { ElMessage.error(e.message) }
}
async function addDict() {
  if (!dictForm.type || !dictForm.label || !dictForm.value) return ElMessage.warning('类型、标签、值必填')
  try {
    await post('/api/admin/dicts', { ...dictForm, enabled: true })
    ElMessage.success('已新增字典项')
    Object.assign(dictForm, { type: dictForm.type, label: '', value: '', sort: 1 })
    loadDicts()
  } catch (e) { ElMessage.error(e.message) }
}
async function toggleDict(row, v) {
  try { await put(`/api/admin/dicts/${row.id}`, { enabled: v }); ElMessage.success('已更新'); loadDicts() } catch (e) { ElMessage.error(e.message) }
}
async function loadLogs() {
  const [from, to] = logRange.value || []
  try { logs.value = await get('/api/admin/logs', { userName: logFilter.userName || undefined, type: logFilter.type || undefined, from: from || undefined, to: to || undefined }) } catch (e) { ElMessage.error(e.message) }
}
function onTab(name) {
  if (name === 'staff') loadStaff()
  if (name === 'hospitals' || name === 'depts') loadOrg()
  if (name === 'roles') loadRoles()
  if (name === 'dicts') loadDicts()
  if (name === 'logs') loadLogs()
}
function switchTab(name) {
  if (!TABS.includes(name)) return
  tab.value = name
  if (name === 'users') loadUsers(); else onTab(name)
}
watch(() => route.query.tab, (t) => { if (t && t !== tab.value) switchTab(t) })
watch(logDetail, (v) => { logDlg.value = !!v })
onMounted(() => { loadOrg().then(() => switchTab(tab.value)) })
</script>

<style scoped>
.roles-wrap { display: grid; grid-template-columns: 240px 1fr; gap: 20px; }
.roles-left { border-right: 1px solid #ebeef5; padding-right: 16px; }
.role-card { border: 1px solid #e4e7ed; border-radius: 8px; padding: 10px 12px; margin-bottom: 10px; cursor: pointer; transition: .15s; }
.role-card:hover { border-color: #409eff; }
.role-card.active { border-color: #409eff; background: #ecf5ff; }
.role-name { font-weight: 600; margin-bottom: 2px; }
.roles-right .perm-title { font-weight: 600; margin: 12px 0 8px; font-size: 13px; }
@media (max-width: 768px) { .roles-wrap { grid-template-columns: 1fr; } .roles-left { border-right: none; padding-right: 0; } }
</style>
