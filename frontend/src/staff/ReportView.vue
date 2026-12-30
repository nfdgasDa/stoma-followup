<template>
  <div v-loading="loading" class="report">
    <template v-if="r">
      <div class="report-block">
        <div class="flex gap12">
          <b style="font-size:15px">{{ r.patientName }} 的康复报告</b>
          <span class="muted">{{ r.inpatientNo }} · {{ r.stomaType || '造口类型未录入' }} · 出院 {{ fmtDay(r.dischargeDate) }}</span>
          <span class="grow" />
          <span class="muted">生成时间 {{ fmtDate(r.generatedAt) }}</span>
        </div>
        <div class="disclaimer">{{ r.disclaimer }}</div>
      </div>

      <div class="report-block">
        <h4>一、随访按时完成率</h4>
        <template v-if="r.followup.insufficient"><el-alert type="info" :closable="false" :title="r.followup.note" /></template>
        <template v-else>
          <div class="kpi-row">
            <div class="kpi"><b>{{ r.followup.onTimeRate }}%</b><span>按时完成率</span></div>
            <div class="kpi"><b>{{ r.followup.done }}/{{ r.followup.total }}</b><span>已完成/计划</span></div>
            <div class="kpi"><b>{{ r.followup.onTime }}</b><span>按时完成次数</span></div>
          </div>
          <el-table :data="r.followup.items" size="small" class="mt12">
            <el-table-column prop="timepoint" label="时点" width="80" />
            <el-table-column prop="planDate" label="计划日" width="110" />
            <el-table-column prop="actualDate" label="实际日" width="110" />
            <el-table-column label="状态" width="90">
              <template #default="{ row }"><el-tag size="small" :type="statusType(row.status)">{{ statusLabel(row.status) }}</el-tag></template>
            </el-table-column>
            <el-table-column label="补录" width="70"><template #default="{ row }">{{ row.makeup ? '是' : '否' }}</template></el-table-column>
          </el-table>
        </template>
      </div>

      <div class="report-block">
        <h4>二、量表总分与维度趋势</h4>
        <template v-if="r.scale.insufficient"><el-alert type="info" :closable="false" :title="r.scale.note" /></template>
        <template v-else>
          <div class="trend-row">
            <div class="trend-item" v-for="it in r.scale.items" :key="it.timepoint">
              <div class="tp">{{ it.timepoint }}</div>
              <div class="rate">{{ Math.round(it.masteryRate * 100) }}%</div>
              <div class="muted">{{ it.totalScore }}/{{ it.maxScore }} 分 · {{ it.level }}</div>
              <div class="muted">{{ fmtDay(it.actualDate) }}</div>
            </div>
          </div>
          <div v-if="r.scale.dimensionTrend.length" class="mt12">
            <div class="muted mb12">维度掌握率（%）</div>
            <el-table :data="r.scale.dimensionTrend" size="small">
              <el-table-column prop="timepoint" label="时点" width="80" />
              <el-table-column v-for="d in allDims" :key="d" :label="d">
                <template #default="{ row }">
                  <div v-if="row.dimensions[d] !== undefined" class="chart-bar">
                    <div class="track"><div class="fill" :style="{ width: row.dimensions[d] + '%' }" /></div>
                    <span style="width:36px">{{ row.dimensions[d] }}</span>
                  </div>
                  <span v-else class="muted">-</span>
                </template>
              </el-table-column>
            </el-table>
          </div>
        </template>
      </div>

      <div class="report-block">
        <h4>三、预警命中</h4>
        <div class="muted mb12">共触发预警 {{ r.warning.count }} 次，已处置 {{ r.warning.handled }} 次</div>
        <el-table v-if="r.warning.items.length" :data="r.warning.items" size="small">
          <el-table-column prop="createdAt" label="时间" width="160"><template #default="{ row }">{{ fmtDate(row.createdAt) }}</template></el-table-column>
          <el-table-column prop="reason" label="预警原因" />
          <el-table-column prop="status" label="状态" width="90"><template #default="{ row }">{{ row.status === 'HANDLED' ? '已处置' : '待处置' }}</template></el-table-column>
          <el-table-column prop="result" label="处置结果" />
        </el-table>
      </div>

      <div class="report-block">
        <h4>四、满意度均分</h4>
        <template v-if="r.satisfaction.insufficient"><el-alert type="info" :closable="false" :title="r.satisfaction.note" /></template>
        <div v-else class="flex gap12">
          <b style="font-size:22px;color:#409eff">{{ r.satisfaction.avgScore }}</b><span class="muted">/ {{ r.satisfaction.maxScore }} 分（{{ fmtDate(r.satisfaction.submittedAt) }} 提交）</span>
        </div>
      </div>

      <div class="report-block">
        <h4>五、护理建议</h4>
        <el-alert v-for="(a, i) in r.advice" :key="i" :title="a" type="success" :closable="false" style="margin-bottom:6px" />
      </div>
    </template>
    <el-empty v-else-if="!loading" description="暂无报告数据" :image-size="60" />
  </div>
</template>
<script setup>
import { computed, ref, watch } from 'vue'
import { get, fmtDate, fmtDay } from '../api'

const props = defineProps({ patientId: { type: [Number, String], required: true } })
const r = ref(null)
const loading = ref(false)
const allDims = computed(() => {
  const set = new Set()
  ;(r.value?.scale?.dimensionTrend || []).forEach(row => Object.keys(row.dimensions || {}).forEach(d => set.add(d)))
  return [...set]
})
function statusLabel(s) { return { PENDING: '待随访', DONE: '已完成', OVERDUE: '逾期', RISK: '失访风险' }[s] || s }
function statusType(s) { return { DONE: 'success', OVERDUE: 'warning', RISK: 'danger', PENDING: 'info' }[s] || 'info' }
async function load() {
  loading.value = true
  try { r.value = await get(`/api/reports/patient/${props.patientId}`) } catch (e) { r.value = null } finally { loading.value = false }
}
watch(() => props.patientId, (v) => { if (v) load() }, { immediate: true })
</script>
<style scoped>
.disclaimer { background: #fff8e6; border: 1px solid #f5dab1; color: #8a6d3b; padding: 8px 12px; border-radius: 6px; font-size: 12px; margin-top: 10px; }
.kpi-row { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }
.kpi { background: #f7f9fc; border-radius: 6px; padding: 12px; text-align: center; }
.kpi b { display: block; font-size: 20px; }
.kpi span { color: #909399; font-size: 12px; }
.trend-row { display: flex; gap: 10px; flex-wrap: wrap; }
.trend-item { flex: 1; min-width: 110px; background: #f7f9fc; border-radius: 6px; padding: 10px; text-align: center; }
.trend-item .tp { font-weight: 600; }
.trend-item .rate { font-size: 20px; color: #409eff; font-weight: 700; }
@media (max-width: 768px) {
  .kpi-row { grid-template-columns: repeat(2, 1fr); gap: 8px; }
  .kpi { padding: 10px 6px; }
  .kpi b { font-size: 17px; }
  .trend-item { min-width: 96px; }
}
</style>
