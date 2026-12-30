<template>
  <div class="page">
    <div class="page-title">人工咨询工单</div>
    <div class="card">
      <div class="flex gap8 mb12">
        <el-radio-group v-model="status" size="small" @change="load">
          <el-radio-button label="">全部</el-radio-button>
          <el-radio-button label="PENDING">待处理</el-radio-button>
          <el-radio-button label="REPLIED">已回复</el-radio-button>
          <el-radio-button label="TIMEOUT">已超时</el-radio-button>
        </el-radio-group>
        <el-button size="small" @click="load">刷新</el-button>
        <span class="muted">急症工单置顶并标红，响应时限 2 小时；普通工单 24 工作小时，超时自动提醒科室负责人</span>
      </div>
      <el-table :data="rows" v-loading="loading" size="small">
        <el-table-column label="工单号" width="170"><template #default="{ row }">{{ row.ticket.ticketNo }}</template></el-table-column>
        <el-table-column label="患者" width="100"><template #default="{ row }">{{ row.patientName }}</template></el-table-column>
        <el-table-column label="类型" width="90"><template #default="{ row }">{{ row.ticket.type }}</template></el-table-column>
        <el-table-column label="描述" min-width="200">
          <template #default="{ row }">
            <el-tag v-if="row.ticket.emergency" type="danger" size="small" style="margin-right:4px">急症</el-tag>{{ row.ticket.description }}
          </template>
        </el-table-column>
        <el-table-column label="状态" width="90">
          <template #default="{ row }"><el-tag size="small" :type="stType(row.ticket.status)">{{ stLabel(row.ticket.status) }}</el-tag></template>
        </el-table-column>
        <el-table-column label="创建时间" width="140"><template #default="{ row }">{{ fmtDate(row.ticket.createdAt) }}</template></el-table-column>
        <el-table-column label="响应时限" width="140"><template #default="{ row }">{{ fmtDate(row.ticket.dueAt) }}</template></el-table-column>
        <el-table-column label="操作" width="90">
          <template #default="{ row }"><el-button type="primary" link @click="open(row)">{{ row.ticket.status === 'REPLIED' ? '查看' : '回复' }}</el-button></template>
        </el-table-column>
      </el-table>
      <el-empty v-if="!loading && rows.length === 0" description="暂无工单" :image-size="70" />
    </div>

    <el-dialog v-model="dlg" :title="`工单 ${cur.ticket?.ticketNo || ''}`" width="620px">
      <template v-if="cur.ticket">
        <el-alert v-if="cur.ticket.emergency" type="error" :closable="false" title="急症工单：请优先处理（响应时限 2 小时）" style="margin-bottom:10px" />
        <el-descriptions :column="2" border size="small">
          <el-descriptions-item label="患者">{{ cur.patientName }}（{{ cur.inpatientNo }}）</el-descriptions-item>
          <el-descriptions-item label="电话">{{ cur.patientPhone }}</el-descriptions-item>
          <el-descriptions-item label="类型">{{ cur.ticket.type }}</el-descriptions-item>
          <el-descriptions-item label="状态">{{ stLabel(cur.ticket.status) }}</el-descriptions-item>
          <el-descriptions-item label="问题描述" :span="2">{{ cur.ticket.description }}</el-descriptions-item>
        </el-descriptions>
        <div class="sub-title">最近随访信息</div>
        <el-table v-if="(cur.recentRecords || []).length" :data="cur.recentRecords" size="small">
          <el-table-column prop="timepoint" label="时点" width="70" />
          <el-table-column label="日期" width="100"><template #default="{ row }">{{ row.actualDate }}</template></el-table-column>
          <el-table-column label="得分"><template #default="{ row }">{{ row.totalScore }}/{{ row.maxScore }}（{{ row.level }}）</template></el-table-column>
          <el-table-column prop="chiefComplaint" label="主诉" />
        </el-table>
        <div v-else class="muted">暂无随访记录</div>
        <div class="sub-title">回复</div>
        <el-input v-model="reply" type="textarea" :rows="3" :disabled="cur.ticket.status === 'REPLIED'" placeholder="填写回复内容（必填）" />
        <div v-if="cur.ticket.status === 'REPLIED'" class="muted mt12">回复时间：{{ fmtDate(cur.ticket.repliedAt) }}</div>
      </template>
      <template #footer>
        <el-button @click="dlg = false">关闭</el-button>
        <el-button v-if="cur.ticket?.status !== 'REPLIED'" type="primary" @click="submit">提交回复</el-button>
      </template>
    </el-dialog>
  </div>
</template>
<script setup>
import { onMounted, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { get, post, fmtDate } from '../api'

const rows = ref([])
const status = ref('')
const loading = ref(false)
const dlg = ref(false)
const cur = ref({})
const reply = ref('')

function stLabel(s) { return { PENDING: '待处理', REPLIED: '已回复', TIMEOUT: '已超时' }[s] || s }
function stType(s) { return { PENDING: 'primary', REPLIED: 'success', TIMEOUT: 'danger' }[s] || 'info' }

async function load() {
  loading.value = true
  try { rows.value = await get('/api/tickets', { status: status.value || undefined }) } catch (e) { ElMessage.error(e.message) } finally { loading.value = false }
}
function open(row) { cur.value = row; reply.value = row.ticket.reply || ''; dlg.value = true; load() }
async function submit() {
  if (!reply.value.trim()) return ElMessage.warning('请填写回复内容')
  try {
    await post(`/api/tickets/${cur.value.ticket.id}/reply`, { reply: reply.value })
    ElMessage.success('回复成功')
    dlg.value = false
    load()
  } catch (e) { ElMessage.error(e.message) }
}
onMounted(load)
</script>
<style scoped>
.sub-title { font-weight: 600; font-size: 13px; margin: 16px 0 8px; padding-left: 8px; border-left: 3px solid #409eff; }
</style>
