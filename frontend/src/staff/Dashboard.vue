<template>
  <div class="page">
    <template v-if="isHead">
      <div class="page-title">统计概览 <span class="muted" style="font-weight:400">（全科随访运行情况）</span></div>
      <div class="stat-grid admin-kpi" v-loading="ovLoading">
        <div class="stat card clickable" v-for="c in adminCards" :key="c.label" :title="'点击查看' + c.label + '明细'" @click="openDetail(c.type)">
          <div class="num" :style="{ color: c.color }">{{ c.value }}</div>
          <div class="label">{{ c.label }}</div>
        </div>
      </div>
      <div class="card mt12">
        <div class="flex mb12 admin-head" style="gap:8px">
          <div class="grow" style="font-weight:600">各时点随访完成率（达标线 85%）</div>
          <el-button size="small" @click="exportCsv('followups')">导出本月随访明细</el-button>
          <el-button size="small" @click="exportCsv('patients')">导出在管患者</el-button>
          <el-button size="small" @click="loadOverview">刷新</el-button>
        </div>
        <div class="bars" v-if="ov">
          <div class="bar-col" v-for="t in ov.timepoints" :key="t.timepoint">
            <div class="bar-val">{{ t.rate == null ? '—' : t.rate + '%' }}</div>
            <div class="bar-track">
              <div class="bar-fill" :class="{ low: t.rate != null && t.rate < 85 }" :style="{ height: (t.rate || 0) + '%' }"></div>
              <div class="bar-line" style="bottom:85%"></div>
            </div>
            <div class="bar-label">{{ t.timepoint }}</div>
            <div class="bar-sub">{{ t.done }}/{{ t.total }}</div>
          </div>
        </div>
        <div class="muted mt8">完成率 = 已完成计划数 ÷ 应完成计划数；补录记录计入完成但不计入按时完成。</div>
      </div>
      <div class="two-col mt12">
        <div class="card">
          <div class="sec-title">近 6 个月按时完成率</div>
          <el-table :data="ov ? ov.trend : []" size="small">
            <el-table-column prop="month" label="月份" width="70" />
            <el-table-column prop="total" label="应随访" width="80" />
            <el-table-column prop="done" label="已完成" width="80" />
            <el-table-column label="完成率"><template #default="{ row }">{{ row.rate == null ? '—' : row.rate + '%' }}</template></el-table-column>
            <el-table-column label="按时完成率"><template #default="{ row }">{{ row.onTimeRate == null ? '—' : row.onTimeRate + '%' }}</template></el-table-column>
          </el-table>
        </div>
        <div class="card">
          <div class="sec-title">医护人员随访完成情况</div>
          <el-table :data="ov ? ov.staffStats : []" size="small" empty-text="暂无随访计划">
            <el-table-column prop="name" label="医护人员" width="100" />
            <el-table-column prop="total" label="应随访" width="80" />
            <el-table-column prop="done" label="已完成" width="80" />
            <el-table-column label="完成率" width="90"><template #default="{ row }">{{ row.rate }}%</template></el-table-column>
            <el-table-column label="状态"><template #default="{ row }"><el-tag size="small" :type="row.rate >= 85 ? 'success' : 'warning'">{{ row.rate >= 85 ? '达标' : '需关注' }}</el-tag></template></el-table-column>
          </el-table>
        </div>
      </div>
      <div class="card mt12" v-if="ov">
        <div class="sec-title">今日动态</div>
        <div class="kpi-row">
          <div class="kpi"><b>{{ ov.today.newPatients }}</b><span>今日新增患者</span></div>
          <div class="kpi"><b>{{ ov.today.doneFollowups }}</b><span>今日完成随访</span></div>
          <div class="kpi"><b style="color:#f56c6c">{{ ov.today.warnings }}</b><span>今日新增预警</span></div>
          <div class="kpi"><b>{{ ov.pendingWarnings }}</b><span>待处理预警</span></div>
          <div class="kpi"><b>{{ ov.monthFollowups }}</b><span>本月完成随访</span></div>
          <div class="kpi"><b>{{ ov.satisfactionSample }}</b><span>有效满意度样本</span></div>
        </div>
        <div class="muted mt8">满意度均分仅在有效样本不少于 5 时展示；手机号默认脱敏，导出与查看完整号码写入操作日志。</div>
      </div>
      <el-dialog v-model="detailDlg" :title="detail?.title || '明细'" width="860px" top="8vh">
        <div class="flex mb8" style="gap:8px;align-items:center">
          <span class="muted grow">共 {{ detail?.total || 0 }} 条；手机号默认脱敏，导出动作写入操作日志。</span>
          <el-button size="small" type="primary" plain @click="exportCsv(detailType)">导出 CSV</el-button>
        </div>
        <el-table :data="detail?.rows || []" size="small" v-loading="detailLoading" max-height="440">
          <el-table-column v-for="c in (detail?.columns || [])" :key="c.key" :prop="c.key" :label="c.label" min-width="100" show-overflow-tooltip />
        </el-table>
      </el-dialog>
    </template>
    <template v-else>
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
    </template>
  </div>
</template>
<script setup>
import { onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { get, download } from '../api'

const router = useRouter()
const isHead = JSON.parse(localStorage.getItem('user_staff') || '{}').role === 'HEAD'
const loading = ref(false)
const ovLoading = ref(false)
const ov = ref(null)
const adminCards = reactive([
  { label: '在管患者', type: 'patients', value: 0, color: '#409eff' },
  { label: '本月新增', type: 'new', value: 0, color: '#7c5cff' },
  { label: '绑定率', type: 'bound', value: '0%', color: '#0f6e6e' },
  { label: '待处理预警', type: 'warnings', value: 0, color: '#f56c6c' },
  { label: '满意度均分', type: 'surveys', value: '—', color: '#e6a23c' },
  { label: '本月随访量', type: 'followups', value: 0, color: '#67c23a' }
])
const detailDlg = ref(false)
const detailLoading = ref(false)
const detail = ref(null)
const detailType = ref('patients')
async function openDetail(type) {
  detailType.value = type
  detail.value = null
  detailDlg.value = true
  detailLoading.value = true
  try {
    detail.value = await get('/api/admin/overview/detail', { type })
  } catch (e) { ElMessage.error(e.message) } finally { detailLoading.value = false }
}
async function exportCsv(type) {
  try {
    const titles = { patients: '在管患者明细', new: '本月新增患者明细', bound: '已绑定患者明细', warnings: '待处理预警明细', surveys: '满意度有效样本明细', followups: '本月完成随访明细' }
    const d = new Date()
    const day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    await download('/api/admin/overview/export', { type }, `${titles[type] || '统计明细'}-${day}.csv`)
    ElMessage.success('已导出 CSV（手机号已脱敏，导出记录已写入操作日志）')
  } catch (e) { ElMessage.error(e.message) }
}
async function loadOverview() {
  ovLoading.value = true
  try {
    const d = await get('/api/admin/overview')
    ov.value = d
    Object.assign(adminCards[0], { value: d.totalPatients })
    Object.assign(adminCards[1], { value: d.newThisMonth })
    Object.assign(adminCards[2], { value: d.bindRate + '%' })
    Object.assign(adminCards[3], { value: d.pendingWarnings })
    Object.assign(adminCards[4], { value: d.satisfactionAvg == null ? '—' : d.satisfactionAvg })
    Object.assign(adminCards[5], { value: d.monthFollowups })
  } catch (e) { console.error(e) } finally { ovLoading.value = false }
}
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
onMounted(() => { if (isHead) loadOverview(); else { load(); loadStats() } })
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
.admin-kpi { grid-template-columns: repeat(6, 1fr); }
.stat.card.clickable { cursor: pointer; transition: .15s; }
.stat.card.clickable:hover { transform: translateY(-2px); box-shadow: 0 6px 18px rgba(64,158,255,.16); }
.sec-title { font-weight: 600; margin-bottom: 10px; }
.bars { display: flex; align-items: flex-end; gap: 24px; padding: 8px 12px 0; height: 220px; }
.bar-col { flex: 1; display: flex; flex-direction: column; align-items: center; height: 100%; }
.bar-val { font-size: 13px; font-weight: 600; margin-bottom: 4px; }
.bar-track { position: relative; flex: 1; width: 42px; background: #f0f3f7; border-radius: 4px 4px 0 0; overflow: visible; display: flex; align-items: flex-end; }
.bar-fill { width: 100%; background: #0f6e6e; border-radius: 4px 4px 0 0; min-height: 2px; }
.bar-fill.low { background: #e6a23c; }
.bar-line { position: absolute; left: -6px; right: -6px; border-top: 1px dashed #f56c6c; }
.bar-label { margin-top: 6px; font-weight: 600; }
.bar-sub { font-size: 12px; color: #909399; }
.two-col { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
@media (max-width: 900px) { .admin-kpi { grid-template-columns: repeat(2, 1fr); } .two-col { grid-template-columns: 1fr; } .bars { gap: 8px; } }
@media (max-width: 768px) { .admin-head .grow { flex: 1 1 100%; } .admin-head .el-button { flex: 1; margin-left: 0; } }
@media (max-width: 768px) { .admin-head .grow { flex: 1 1 100%; } .admin-head .el-button { flex: 1; margin-left: 0; } }
.admin-kpi { grid-template-columns: repeat(6, 1fr); }
.stat.card.clickable { cursor: pointer; transition: .15s; }
.stat.card.clickable:hover { transform: translateY(-2px); box-shadow: 0 6px 18px rgba(64,158,255,.16); }
.sec-title { font-weight: 600; margin-bottom: 10px; }
.bars { display: flex; align-items: flex-end; gap: 24px; padding: 8px 12px 0; height: 220px; }
.bar-col { flex: 1; display: flex; flex-direction: column; align-items: center; height: 100%; }
.bar-val { font-size: 13px; font-weight: 600; margin-bottom: 4px; }
.bar-track { position: relative; flex: 1; width: 42px; background: #f0f3f7; border-radius: 4px 4px 0 0; overflow: visible; display: flex; align-items: flex-end; }
.bar-fill { width: 100%; background: #0f6e6e; border-radius: 4px 4px 0 0; min-height: 2px; }
.bar-fill.low { background: #e6a23c; }
.bar-line { position: absolute; left: -6px; right: -6px; border-top: 1px dashed #f56c6c; }
.bar-label { margin-top: 6px; font-weight: 600; }
.bar-sub { font-size: 12px; color: #909399; }
.two-col { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
@media (max-width: 900px) { .admin-kpi { grid-template-columns: repeat(2, 1fr); } .two-col { grid-template-columns: 1fr; } .bars { gap: 8px; } }
</style>
