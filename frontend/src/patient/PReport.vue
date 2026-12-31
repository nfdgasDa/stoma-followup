<template>
  <div class="p-top">
    <van-nav-bar title="个人康复报告" left-arrow @click-left="goBack" />
    <van-loading v-if="loading" class="loading" />
    <div v-else-if="r" class="wrap">
      <div class="head">
        <div class="name">{{ r.patientName }}</div>
        <div class="muted">{{ r.inpatientNo }} · {{ r.stomaType || '—' }} · 出院 {{ fmtDay(r.dischargeDate) }}</div>
        <div class="muted">生成时间 {{ fmtDate(r.generatedAt) }}</div>
      </div>

      <div class="card">
        <div class="c-title">随访按时完成率</div>
        <template v-if="r.followup.insufficient"><div class="muted">{{ r.followup.note }}</div></template>
        <template v-else>
          <div class="big">{{ r.followup.onTimeRate }}<span>%</span></div>
          <div class="muted">已完成 {{ r.followup.done }}/{{ r.followup.total }} 次，按时完成 {{ r.followup.onTime }} 次</div>
          <div class="bars">
            <div v-for="it in r.followup.items" :key="it.timepoint" class="bar-row">
              <span class="tp">{{ it.timepoint }}</span>
              <span class="grow">{{ it.planDate }}</span>
              <van-tag :type="it.status === 'DONE' ? 'success' : it.status === 'PENDING' ? 'primary' : 'warning'">{{ stLabel(it.status) }}</van-tag>
            </div>
          </div>
        </template>
      </div>

      <div class="card">
        <div class="c-title">量表掌握度趋势</div>
        <template v-if="r.scale.insufficient"><div class="muted">{{ r.scale.note }}</div></template>
        <template v-else>
          <div v-for="it in r.scale.items" :key="it.timepoint" class="scale-row">
            <span class="tp">{{ it.timepoint }}</span>
            <div class="track"><div class="fill" :style="{ width: Math.round(it.masteryRate * 100) + '%' }" /></div>
            <span class="rate">{{ Math.round(it.masteryRate * 100) }}%</span>
          </div>
          <div v-if="r.scale.dimensionTrend.length" class="dim-wrap">
            <div v-for="row in r.scale.dimensionTrend" :key="row.timepoint" class="dim-row">
              <b>{{ row.timepoint }}</b>
              <span v-for="(v, k) in row.dimensions" :key="k" class="dim-chip">{{ k }} {{ v }}%</span>
            </div>
          </div>
        </template>
      </div>

      <div class="card">
        <div class="c-title">预警情况</div>
        <div>共触发预警 <b style="color:#ee0a24">{{ r.warning.count }}</b> 次，已处置 {{ r.warning.handled }} 次</div>
        <div v-for="(w, i) in r.warning.items" :key="i" class="warn-row">
          <span class="muted">{{ fmtDay(w.createdAt) }}</span> {{ w.reason }}
        </div>
      </div>

      <div class="card">
        <div class="c-title">满意度评价</div>
        <template v-if="r.satisfaction.insufficient"><div class="muted">{{ r.satisfaction.note }}</div></template>
        <div v-else>满意度均分 <b class="big-inline">{{ r.satisfaction.avgScore }}</b> / {{ r.satisfaction.maxScore }}</div>
      </div>

      <div class="card advice">
        <div class="c-title">护理建议</div>
        <div v-for="(a, i) in r.advice" :key="i" class="advice-item">· {{ a }}</div>
      </div>

      <div class="disclaimer">{{ r.disclaimer }}</div>
    </div>
  </div>
</template>
<script setup>
import { onMounted, ref } from 'vue'
import { get, fmtDate, fmtDay } from '../api'
import { useGoBack } from './back'
const goBack = useGoBack()

const r = ref(null)
const loading = ref(true)
const stLabel = s => ({ PENDING: '待随访', DONE: '已完成', OVERDUE: '已逾期', RISK: '失访风险' }[s] || s)
onMounted(async () => {
  try { r.value = await get('/api/patient/reports') } catch (e) {} finally { loading.value = false }
})
</script>
<style scoped>
.wrap { padding: 12px 12px 30px; }
.head { padding: 4px 4px 10px; }
.head .name { font-size: 18px; font-weight: 600; color: #2f9e79; }
.muted { color: #909399; font-size: 12px; }
.card { background: #fff; border-radius: 12px; padding: 14px; margin-bottom: 10px; }
.c-title { font-weight: 600; margin-bottom: 8px; }
.big { font-size: 32px; font-weight: 700; color: #2f9e79; }
.big span { font-size: 16px; }
.big-inline { font-size: 22px; color: #2f9e79; }
.bars { margin-top: 10px; }
.bar-row { display: flex; align-items: center; gap: 8px; font-size: 13px; padding: 5px 0; border-bottom: 1px dashed #f0f2f5; }
.grow { flex: 1; }
.tp { font-weight: 600; width: 48px; color: #2f9e79; }
.scale-row { display: flex; align-items: center; gap: 8px; margin: 6px 0; font-size: 13px; }
.track { flex: 1; height: 10px; background: #f0f2f5; border-radius: 5px; overflow: hidden; }
.fill { height: 100%; background: #2f9e79; border-radius: 5px; }
.rate { width: 44px; text-align: right; font-weight: 600; }
.dim-wrap { margin-top: 8px; }
.dim-row { font-size: 12px; margin: 6px 0; color: #606266; }
.dim-chip { display: inline-block; background: #ecf7f3; color: #2f9e79; border-radius: 10px; padding: 1px 8px; margin: 2px 4px 0 0; }
.warn-row { font-size: 12px; margin-top: 6px; color: #606266; }
.advice { background: #f0f9eb; }
.advice-item { font-size: 13px; line-height: 1.7; color: #3d7a2a; }
.disclaimer { font-size: 12px; color: #8a6d3b; background: #fff8e6; border: 1px solid #f5dab1; border-radius: 8px; padding: 10px 12px; line-height: 1.7; }
.loading { display: block; margin: 40px auto; }
</style>
