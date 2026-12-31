<template>
  <div class="page">
    <div class="page-title">公益活动</div>
    <div class="card">
      <div class="flex gap8 mb12">
        <span class="grow muted">活动执行（签到等）为线下环节，系统负责发布、报名、名单查看与导出</span>
        <el-button v-if="isHead" type="primary" size="small" @click="openEdit()">发布活动</el-button>
      </div>
      <el-table :data="rows" v-loading="loading" size="small">
        <el-table-column label="活动标题" min-width="160"><template #default="{ row }">{{ row.activity.title }}</template></el-table-column>
        <el-table-column label="时间" width="140"><template #default="{ row }">{{ fmtDate(row.activity.startTime) }}</template></el-table-column>
        <el-table-column prop="location" label="地点" width="150" />
        <el-table-column label="名额" width="110"><template #default="{ row }">{{ row.signedCount }} / {{ row.activity.quota }}</template></el-table-column>
        <el-table-column label="剩余" width="70"><template #default="{ row }">{{ row.remaining }}</template></el-table-column>
        <el-table-column label="状态" width="100">
          <template #default="{ row }">
            <el-tag size="small" :type="row.activity.status === 'OPEN' ? 'success' : row.activity.status === 'CLOSED' ? 'warning' : 'info'">{{ stLabel(row.activity.status) }}</el-tag>
            <el-tag v-if="!row.activity.listed" type="danger" size="small" style="margin-left:4px">已下架</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="成果" width="70"><template #default="{ row }"><el-tag v-if="row.activity.result" size="small" type="success">已展示</el-tag><span v-else class="muted">—</span></template></el-table-column>
        <el-table-column label="操作" width="250">
          <template #default="{ row }">
            <el-button link type="primary" @click="openSignups(row)">报名名单</el-button>
            <el-button link type="success" @click="exportList(row)">导出名单</el-button>
            <template v-if="isHead">
              <el-button link type="primary" @click="openEdit(row.activity)">编辑</el-button>
              <el-button v-if="row.activity.listed" link type="danger" @click="toggleListed(row, false)">下架</el-button>
              <el-button v-else link type="success" @click="toggleListed(row, true)">上架</el-button>
            </template>
          </template>
        </el-table-column>
      </el-table>
    </div>

    <el-dialog v-model="dlg" :title="form.id ? '编辑活动' : '发布活动'" width="560px">
      <el-form label-width="80px" size="small">
        <el-form-item label="标题" required><el-input v-model="form.title" /></el-form-item>
        <el-form-item label="时间" required><el-date-picker v-model="form.startTime" type="datetime" value-format="YYYY-MM-DDTHH:mm:ss" style="width:100%" /></el-form-item>
        <el-form-item label="地点" required><el-input v-model="form.location" /></el-form-item>
        <el-form-item label="名额" required><el-input-number v-model="form.quota" :min="1" /></el-form-item>
        <el-form-item label="简介"><el-input v-model="form.description" type="textarea" :rows="3" /></el-form-item>
        <el-form-item label="成果展示"><el-input v-model="form.result" type="textarea" :rows="3" placeholder="活动结束后的成果展示内容（如参与人数、现场照片说明、患者反馈），保存后患者端活动详情可见" /></el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dlg = false">取消</el-button>
        <el-button type="primary" @click="save">保存</el-button>
      </template>
    </el-dialog>

    <el-drawer v-model="sDlg" :title="`报名名单 · ${sTitle}`" size="480px">
      <div class="muted mb12">手机号已脱敏展示；导出仅在活动前 1 天起可用，导出操作记入操作日志</div>
      <el-table :data="signups" size="small">
        <el-table-column type="index" label="#" width="50" />
        <el-table-column prop="name" label="姓名" width="100" />
        <el-table-column prop="phoneMasked" label="手机号（脱敏）" width="140" />
        <el-table-column label="报名时间"><template #default="{ row }">{{ fmtDate(row.createdAt) }}</template></el-table-column>
      </el-table>
    </el-drawer>
  </div>
</template>
<script setup>
import { onMounted, reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { get, post, put, fmtDate } from '../api'

const user = JSON.parse(localStorage.getItem('user_staff') || '{}')
const isHead = user.role === 'HEAD'
const rows = ref([])
const loading = ref(false)
const dlg = ref(false)
const form = reactive({ id: null, title: '', startTime: '', location: '', quota: 20, description: '', result: '' })
const sDlg = ref(false)
const sTitle = ref('')
const signups = ref([])

const stLabel = s => ({ OPEN: '报名中', CLOSED: '已截止', FINISHED: '已结束' }[s] || s)

async function load() {
  loading.value = true
  try { rows.value = await get('/api/activities') } catch (e) { ElMessage.error(e.message) } finally { loading.value = false }
}
function openEdit(a) {
  Object.assign(form, a ? { id: a.id, title: a.title, startTime: a.startTime, location: a.location, quota: a.quota, description: a.description, result: a.result || '' } : { id: null, title: '', startTime: '', location: '', quota: 20, description: '', result: '' })
  dlg.value = true
}
async function save() {
  if (!form.title || !form.startTime || !form.location) return ElMessage.warning('标题、时间、地点必填')
  try {
    if (form.id) await put(`/api/activities/${form.id}`, form)
    else await post('/api/activities', form)
    ElMessage.success(form.id ? '已保存' : '活动已发布，状态为报名中')
    dlg.value = false
    load()
  } catch (e) { ElMessage.error(e.message) }
}
async function toggleListed(row, on) {
  try {
    await post(`/api/activities/${row.activity.id}/${on ? 'online' : 'offline'}`)
    ElMessage.success(on ? '已上架' : '已下架，患者端不再展示')
    load()
  } catch (e) { ElMessage.error(e.message) }
}
async function openSignups(row) {
  sTitle.value = row.activity.title
  signups.value = await get(`/api/activities/${row.activity.id}/signups`)
  sDlg.value = true
}
async function exportList(row) {
  try {
    const d = await get(`/api/activities/${row.activity.id}/export`)
    const blob = new Blob([d.content], { type: 'text/csv;charset=utf-8' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = d.filename
    a.click()
    URL.revokeObjectURL(a.href)
    ElMessage.success(`已导出 ${d.count} 条报名记录（手机号中间 4 位已脱敏）`)
  } catch (e) { ElMessage.error(e.message) }
}
onMounted(load)
</script>
