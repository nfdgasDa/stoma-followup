<template>
  <div class="page">
    <div class="page-title">系统管理 <span class="muted" style="font-weight:400">（仅科室负责人可操作，越权访问将返回 403 并记入日志）</span></div>
    <div class="card">
      <el-tabs v-model="tab" @tab-change="onTab">
        <el-tab-pane label="用户管理" name="users">
          <div class="flex gap8 mb12">
            <el-input v-model="uFilter.keyword" placeholder="姓名 / 账号" clearable size="small" style="width:180px" @keyup.enter="loadUsers" />
            <el-select v-model="uFilter.role" placeholder="角色" clearable size="small" style="width:120px" @change="loadUsers">
              <el-option label="科室负责人" value="HEAD" /><el-option label="医护" value="DOCTOR" /><el-option label="患者" value="PATIENT" />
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
            <el-table-column prop="deptId" label="科室ID" width="70" />
            <el-table-column prop="staffNo" label="工号" width="80" />
            <el-table-column prop="title" label="职称" width="110" />
            <el-table-column prop="phone" label="手机号" width="120" />
            <el-table-column label="状态" width="80">
              <template #default="{ row }"><el-tag size="small" :type="row.status === 'ACTIVE' ? 'success' : 'danger'">{{ row.status === 'ACTIVE' ? '启用' : '停用' }}</el-tag></template>
            </el-table-column>
            <el-table-column label="操作" width="230">
              <template #default="{ row }">
                <el-button link type="primary" @click="openUser(row)">编辑</el-button>
                <el-button link type="warning" @click="resetPwd(row)">重置密码</el-button>
                <el-button link :type="row.status === 'ACTIVE' ? 'danger' : 'success'" @click="toggleUser(row)">{{ row.status === 'ACTIVE' ? '停用' : '启用' }}</el-button>
              </template>
            </el-table-column>
          </el-table>
        </el-tab-pane>

        <el-tab-pane label="医院与科室" name="org">
          <div class="sub-title">医院信息</div>
          <el-form v-if="hospital" label-width="80px" size="small" style="max-width:620px">
            <el-form-item label="名称"><el-input v-model="hospital.name" /></el-form-item>
            <el-form-item label="等级"><el-input v-model="hospital.level" /></el-form-item>
            <el-form-item label="地址"><el-input v-model="hospital.address" /></el-form-item>
            <el-form-item label="电话"><el-input v-model="hospital.phone" /></el-form-item>
            <el-button type="primary" @click="saveHospital">保存医院信息</el-button>
          </el-form>
          <div class="sub-title">科室列表</div>
          <div class="flex gap8 mb12">
            <el-input v-model="deptForm.name" placeholder="科室名称" size="small" style="width:200px" />
            <el-input v-model="deptForm.intro" placeholder="科室简介" size="small" style="flex:1" />
            <el-button type="primary" size="small" @click="addDept">新增科室</el-button>
          </div>
          <el-table :data="depts" size="small">
            <el-table-column prop="id" label="ID" width="60" />
            <el-table-column prop="name" label="科室名称" width="160" />
            <el-table-column prop="intro" label="简介" />
            <el-table-column prop="status" label="状态" width="80" />
          </el-table>
        </el-tab-pane>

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
              <template #default="{ row }"><el-button link type="danger" @click="removeDict(row)">删除</el-button></template>
            </el-table-column>
          </el-table>
        </el-tab-pane>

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
          </el-table>
        </el-tab-pane>
      </el-tabs>
    </div>

    <el-dialog v-model="uDlg" :title="uForm.id ? '编辑用户' : '新增用户'" width="480px">
      <el-form label-width="80px" size="small">
        <el-form-item label="账号" required><el-input v-model="uForm.username" :disabled="!!uForm.id" placeholder="登录账号" /></el-form-item>
        <el-form-item label="姓名" required><el-input v-model="uForm.realName" /></el-form-item>
        <el-form-item label="角色" required>
          <el-select v-model="uForm.role" style="width:100%"><el-option label="科室负责人" value="HEAD" /><el-option label="医护" value="DOCTOR" /></el-select>
        </el-form-item>
        <el-form-item label="所属科室" required>
          <el-select v-model="uForm.deptId" style="width:100%"><el-option v-for="d in depts" :key="d.id" :label="d.name" :value="d.id" /></el-select>
        </el-form-item>
        <el-form-item label="工号"><el-input v-model="uForm.staffNo" /></el-form-item>
        <el-form-item label="职称"><el-input v-model="uForm.title" /></el-form-item>
        <el-form-item label="手机号"><el-input v-model="uForm.phone" /></el-form-item>
        <div class="muted" v-if="!uForm.id">初始密码 123456，首次登录须修改密码</div>
      </el-form>
      <template #footer>
        <el-button @click="uDlg = false">取消</el-button>
        <el-button type="primary" @click="saveUser">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>
<script setup>
import { onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { get, post, put, del, fmtDate } from '../api'

const tab = ref('users')
const loading = ref(false)
const users = ref([])
const uFilter = reactive({ keyword: '', role: '', status: '' })
const uDlg = ref(false)
const uForm = reactive({ id: null, username: '', realName: '', role: 'DOCTOR', deptId: null, staffNo: '', title: '', phone: '' })
const hospital = ref(null)
const depts = ref([])
const deptForm = reactive({ name: '', intro: '' })
const dicts = ref([])
const dictType = ref('')
const dictForm = reactive({ type: '', label: '', value: '', sort: 1 })
const logs = ref([])
const logFilter = reactive({ userName: '', type: '' })
const logRange = ref([])

const roleLabel = r => ({ HEAD: '科室负责人', DOCTOR: '医护', PATIENT: '患者' }[r] || r)
const dictTypes = ['gender', 'stomaType', 'stomaNature', 'followupMode', 'problemType']

async function loadUsers() {
  loading.value = true
  try { users.value = await get('/api/admin/users', { keyword: uFilter.keyword || undefined, role: uFilter.role || undefined, status: uFilter.status || undefined }) } catch (e) { ElMessage.error(e.message) } finally { loading.value = false }
}
function openUser(u) {
  Object.assign(uForm, u ? { id: u.id, username: u.username, realName: u.realName, role: u.role, deptId: u.deptId, staffNo: u.staffNo, title: u.title, phone: u.phone } : { id: null, username: '', realName: '', role: 'DOCTOR', deptId: depts.value[0]?.id || null, staffNo: '', title: '', phone: '' })
  uDlg.value = true
}
async function saveUser() {
  if (!uForm.id && (!uForm.username || !uForm.realName)) return ElMessage.warning('账号、姓名必填')
  try {
    if (uForm.id) await put(`/api/admin/users/${uForm.id}`, uForm)
    else await post('/api/admin/users', uForm)
    ElMessage.success('已保存')
    uDlg.value = false
    loadUsers()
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
async function loadOrg() {
  try {
    const hs = await get('/api/admin/hospitals')
    hospital.value = hs[0] || null
    depts.value = await get('/api/admin/departments')
  } catch (e) { ElMessage.error(e.message) }
}
async function saveHospital() {
  try { hospital.value = await put(`/api/admin/hospitals/${hospital.value.id}`, hospital.value); ElMessage.success('已保存') } catch (e) { ElMessage.error(e.message) }
}
async function addDept() {
  if (!deptForm.name) return ElMessage.warning('科室名称必填')
  try {
    await post('/api/admin/departments', { ...deptForm, hospitalId: hospital.value?.id || 1, status: 'ACTIVE' })
    ElMessage.success('已新增科室')
    deptForm.name = ''; deptForm.intro = ''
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
async function removeDict(row) {
  try {
    await ElMessageBox.confirm(`删除字典项「${row.label}」？`, '提示', { type: 'warning' })
    await del(`/api/admin/dicts/${row.id}`)
    ElMessage.success('已删除')
    loadDicts()
  } catch (e) { if (e !== 'cancel' && e?.message) ElMessage.error(e.message) }
}
async function loadLogs() {
  const [from, to] = logRange.value || []
  try { logs.value = await get('/api/admin/logs', { userName: logFilter.userName || undefined, type: logFilter.type || undefined, from: from || undefined, to: to || undefined }) } catch (e) { ElMessage.error(e.message) }
}
function onTab(name) {
  if (name === 'org') loadOrg()
  if (name === 'dicts') loadDicts()
  if (name === 'logs') loadLogs()
}
onMounted(() => { loadOrg().then(loadUsers) })
</script>
<style scoped>
.sub-title { font-weight: 600; font-size: 13px; margin: 16px 0 8px; padding-left: 8px; border-left: 3px solid #409eff; }
</style>
