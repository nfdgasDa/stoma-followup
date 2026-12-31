<template>
  <div class="page">
    <div class="page-title">工作台</div>
    <div class="stat-grid">
      <div class="stat card" v-for="c in cards" :key="c.key" @click="go(c)">
        <div class="num" :style="{ color: c.color }">{{ c.value }}</div>
        <div class="label">{{ c.label }}</div>
      </div>
    </div>

    <div v-if="!isHead" class="card mt12">
      <div class="flex mb12">
        <div class="grow" style="font-weight:600">今日待随访</div>
        <el-button size="small" @click="load">刷新</el-button>
      </div>
      <el-table :data="summary.list" size="small" v-loading="loading">
        <el-table-column prop="patientName" label="患者" width="100" />
        <el-table-column prop="inpatientNo" label="住院号" width="120" />
        <el-table-column prop="timepoint" label="时点" width="80" />
        <el-table-column prop="planDate" label="计划日" width="110" />
        <el-table-column prop="mode" label="方式" width="90" />
        <el-table-column label="分组" width="100">
          <template #default="{ row }"><el-tag size="small" :type="tagType(row.group)">{{ groupLabel(row.group) }}</el-tag></template>
        </el-table-column>
        <el-table-column label="操作" width="100">
          <template #default="{ row }"><el-button size="small" type="primary" link @click="$router.push('/staff/followups')">去处理</el-button></template>
        </el-table-column>
      </el-table>
      <el-empty v-if="!loading && summary.list.length === 0" description="暂无待随访计划" :image-size="70" />
    </div>

    <div class="card mt12">
      <div class="flex mb12">
        <div class="grow" style="font-weight:600">随访完成情况</div>
        <el-date-picker v-model="range" type="daterange" value-format="YYYY-MM-DD" size="small" start-placeholder="开始" end-placeholder="结束" @change="loadStats" />
      </div>
      <div class="kpi-row" v-if="stats">
        <div class="kpi"><b>{{ stats.total }}</b><span>计划总数</span></div>
        <div class="kpi"><b>{{ stats.done }}</b><span>已完成</span></div>
        <div class="kpi"><b>{{ stats.completionRate }}%</b><span>完成率</span></div>
        <div class="kpi"><b>{{ stats.onTimeRate }}%</b><span>按时完成率</span></div>
        <div class="kpi"><b>{{ stats.overdueRate }}%</b><span>逾期率</span></div>
        <div class="kpi"><b style="color:#f56c6c">{{ stats.riskCount }}</b><span>失访风险</span></div>
        <div class="kpi"><b>{{ stats.satisfactionAvg ?? '—' }}</b><span>满意度均分</span></div>
      </div>
    </div>
  </div>
</template>
<script setup>
import { onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { get } from '../api'

const router = useRouter()
const isHead = JSON.parse(localStorage.getItem('user_staff') || '{}').role === 'HEAD'
const loading = ref(false)
const summary = reactive({ TODAY: 0, TOMORROW: 0, OVERDUE: 0, RISK: 0, DONE: 0, pendingTickets: 0, list: [] })
const stats = ref(null)
const range = ref([])

const cards = reactive([
  { key: 'TODAY', label: '今日待随访', value: 0, color: '#409eff', to: '/staff/followups?group=TODAY' },
  { key: 'TOMORROW', label: '明日待随访', value: 0, color: '#7c5cff', to: '/staff/followups?group=TOMORROW' },
  { key: 'OVERDUE', label: '逾期未访', value: 0, color: '#e6a23c', to: '/staff/followups?group=OVERDUE' },
  { key: 'RISK', label: '失访风险', value: 0, color: '#f56c6c', to: '/staff/followups?group=RISK' },
  { key: 'DONE', label: '已完成随访', value: 0, color: '#67c23a', to: '/staff/followups?group=DONE' },
  { key: 'pendingTickets', label: '待回复工单', value: 0, color: '#e6a23c', to: '/staff/tickets' }
])

function go(c) { if (!isHead) router.push(c.to) }
function groupLabel(g) { return { TODAY: '今日', TOMORROW: '明日', OVERDUE: '逾期', RISK: '风险', UPCOMING: '未到期', DONE: '已完成' }[g] || g }
function tagType(g) { return { TODAY: 'primary', TOMORROW: '', OVERDUE: 'warning', RISK: 'danger', DONE: 'success' }[g] || 'info' }

async function load() {
  loading.value = true
  try {
    const d = await get('/api/dashboard/summary')
    Object.assign(summary, d)
    cards.forEach(c => c.value = d[c.key] ?? 0)
  } catch (e) { console.error(e) } finally { loading.value = false }
}
async function loadStats() {
  const [from, to] = range.value || []
  stats.value = await get('/api/dashboard/stats', { from, to })
}
onMounted(() => { load(); loadStats() })
</script>
<style scoped>
.stat-grid { display: grid; grid-template-columns: repeat(6, 1fr); gap: 12px; }
.stat { cursor: pointer; text-align: center; padding: 18px 8px; transition: .15s; }
.stat:hover { box-shadow: 0 4px 14px rgba(64,158,255,.18); transform: translateY(-1px); }
.stat .num { font-size: 26px; font-weight: 700; }
.stat .label { color: #909399; font-size: 13px; margin-top: 4px; }
.kpi-row { display: grid; grid-template-columns: repeat(7, 1fr); gap: 12px; }
.kpi { background: #f7f9fc; border-radius: 6px; padding: 14px; text-align: center; }
.kpi b { display: block; font-size: 22px; }
.kpi span { color: #909399; font-size: 12px; }
@media (max-width: 768px) {
  .stat-grid { grid-template-columns: repeat(2, 1fr); gap: 10px; }
  .stat { padding: 14px 6px; }
  .stat .num { font-size: 22px; }
  .kpi-row { grid-template-columns: repeat(2, 1fr); gap: 8px; }
  .kpi { padding: 10px 6px; }
  .kpi b { font-size: 18px; }
}
</style>
