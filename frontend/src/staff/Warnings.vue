<template>
  <div class="page">
    <div class="page-title">预警处理</div>
    <div class="card">
      <div class="flex gap8 mb12">
        <el-radio-group v-model="status" size="small" @change="load">
          <el-radio-button label="">全部</el-radio-button>
          <el-radio-button label="PENDING">待处置</el-radio-button>
          <el-radio-button label="HANDLED">已处置</el-radio-button>
        </el-radio-group>
        <el-button size="small" @click="load">刷新</el-button>
      </div>
      <el-table :data="rows" v-loading="loading" size="small">
        <el-table-column label="患者" width="110"><template #default="{ row }">{{ pname(row.patientId) }}</template></el-table-column>
        <el-table-column prop="reason" label="预警原因" />
        <el-table-column label="状态" width="90">
          <template #default="{ row }"><el-tag size="small" :type="row.status === 'PENDING' ? 'danger' : 'success'">{{ row.status === 'PENDING' ? '待处置' : '已处置' }}</el-tag></template>
        </el-table-column>
        <el-table-column label="生成时间" width="150"><template #default="{ row }">{{ fmtDate(row.createdAt) }}</template></el-table-column>
        <el-table-column prop="result" label="处置结果" />
        <el-table-column label="处置时间" width="150"><template #default="{ row }">{{ fmtDate(row.handledAt) }}</template></el-table-column>
        <el-table-column label="操作" width="90">
          <template #default="{ row }"><el-button v-if="row.status === 'PENDING'" type="primary" link @click="openHandle(row)">处置</el-button></template>
        </el-table-column>
      </el-table>
      <el-empty v-if="!loading && rows.length === 0" description="暂无预警" :image-size="70" />
    </div>

    <el-dialog v-model="dlg" title="预警处置" width="440px">
      <div class="muted mb12">{{ cur.reason }}</div>
      <el-input v-model="result" type="textarea" :rows="3" placeholder="填写处置结果（必填）" />
      <template #footer>
        <el-button @click="dlg = false">取消</el-button>
        <el-button type="primary" @click="submit">提交</el-button>
      </template>
    </el-dialog>
  </div>
</template>
<script setup>
import { onMounted, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { get, post, fmtDate } from '../api'

const rows = ref([])
const patients = ref([])
const status = ref('')
const loading = ref(false)
const dlg = ref(false)
const cur = ref({})
const result = ref('')

const pname = id => patients.value.find(p => p.id === id)?.name || `#${id}`

async function load() {
  loading.value = true
  try {
    if (!patients.value.length) patients.value = await get('/api/patients')
    rows.value = await get('/api/warnings', { status: status.value || undefined })
  } catch (e) { ElMessage.error(e.message) } finally { loading.value = false }
}
function openHandle(row) { cur.value = row; result.value = ''; dlg.value = true }
async function submit() {
  if (!result.value.trim()) return ElMessage.warning('请填写处置结果')
  try {
    await post(`/api/warnings/${cur.value.id}/handle`, { result: result.value })
    ElMessage.success('已处置')
    dlg.value = false
    load()
  } catch (e) { ElMessage.error(e.message) }
}
onMounted(load)
</script>
