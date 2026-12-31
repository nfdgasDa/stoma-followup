<template>
  <div class="p-top">
    <van-nav-bar title="随访详情" left-arrow @click-left="goBack" />
    <div v-if="plan" class="content">
      <div class="head">
        <div class="tp">{{ plan.timepoint }} 随访</div>
        <div class="meta">计划日期 {{ plan.planDate }} · {{ modeLabel(plan.mode) }} · {{ statusLabel(plan.status) }}</div>
      </div>

      <template v-if="record">
        <div class="result-card">
          <div class="score">{{ record.totalScore }}<span>/ {{ record.maxScore }}</span></div>
          <div class="level">掌握率 {{ Math.round(record.masteryRate * 100) }}% · {{ record.level }}</div>
          <div class="muted">{{ record.makeup ? '补录原因：' + (record.lateReason || '') : '按时完成' }} · 完成日期 {{ record.actualDate }}</div>
        </div>
        <div class="q-list">
          <div v-for="(a, i) in answers" :key="i" class="q-row">
            <div class="q-text">{{ i + 1 }}. {{ a.question }}</div>
            <div class="q-score">得分 {{ a.score }} <van-tag v-if="a.warning" type="danger" style="margin-left:6px">需就医提示</van-tag></div>
          </div>
        </div>
        <div v-if="record.advice" class="advice"><b>医护建议：</b>{{ record.advice }}</div>
      </template>

      <template v-else-if="plan.mode === 'ONLINE'">
        <div class="muted" style="padding: 0 16px 8px">请根据近期实际情况作答，提交后不可修改。</div>
        <div v-for="(q, qi) in questions" :key="q.id" class="q-card">
          <div class="q-title">{{ qi + 1 }}. {{ q.content }}</div>
          <van-radio-group v-if="q.type === 'SINGLE'" v-model="ansOne[q.id]">
            <van-cell-group inset>
              <van-cell v-for="(o, oi) in parseOpts(q.options)" :key="oi" :title="o.label" clickable @click="ansOne[q.id] = oi">
                <template #right-icon><van-radio :name="oi" /></template>
              </van-cell>
            </van-cell-group>
          </van-radio-group>
          <van-checkbox-group v-else v-model="ansMulti[q.id]">
            <van-cell-group inset>
              <van-cell v-for="(o, oi) in parseOpts(q.options)" :key="oi" :title="o.label" clickable @click="toggle(q, oi)">
                <template #right-icon><van-checkbox :name="oi" /></template>
              </van-cell>
            </van-cell-group>
          </van-checkbox-group>
        </div>
        <van-cell-group inset style="margin-top: 12px">
          <van-field v-model="form.chiefComplaint" label="目前不适" type="textarea" rows="2" placeholder="如造口周围红肿、疼痛等，无则填无" />
          <van-field v-if="isLate" v-model="form.lateReason" label="未按时原因" type="textarea" rows="2" placeholder="已超过计划日期，请说明原因（必填）" />
        </van-cell-group>
        <div style="padding: 16px">
          <van-button type="primary" block round color="#2f9e79" :loading="submitting" @click="submit">提交随访</van-button>
        </div>
      </template>

      <template v-else>
        <van-notice-bar left-icon="info-o" :scrollable="false" wrapable
          :text="plan.status === 'DONE' ? '本次随访已完成，感谢配合。' : '该时点为' + modeLabel(plan.mode) + '，请等待医护人员联系您完成随访；如有不适可先在「咨询」页提问。'" />
        <div style="padding: 16px">
          <van-button block round plain type="primary" color="#2f9e79" @click="$router.push('/patient/consult')">有问题？去在线咨询</van-button>
        </div>
      </template>
    </div>
    <van-loading v-else class="loading" />
  </div>
</template>
<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { useRoute } from 'vue-router'
import { get, post } from '../api'
import { showSuccessToast, showToast } from 'vant'
import { useGoBack } from './back'
const goBack = useGoBack()

const route = useRoute()
const plan = ref(null)
const questions = ref([])
const record = ref(null)
const ansOne = reactive({})
const ansMulti = reactive({})
const form = reactive({ chiefComplaint: '', lateReason: '' })
const submitting = ref(false)
const today = new Date().toISOString().slice(0, 10)

const answers = computed(() => { try { return JSON.parse(record.value?.answers || '[]') } catch (e) { return [] } })
const isLate = computed(() => plan.value && plan.value.planDate < today)
const modeLabel = m => ({ PHONE: '电话随访', ONLINE: '网络随访', CLINIC: '门诊随访' }[m] || m)
const statusLabel = s => ({ PENDING: '待随访', DONE: '已完成', OVERDUE: '已逾期', RISK: '失访风险' }[s] || s)
const parseOpts = s => { try { return JSON.parse(s || '[]') } catch (e) { return [] } }

function toggle(q, oi) {
  const arr = ansMulti[q.id] || (ansMulti[q.id] = [])
  const i = arr.indexOf(oi)
  if (i >= 0) arr.splice(i, 1); else arr.push(oi)
}
async function load() {
  const d = await get(`/api/patient/plans/${route.params.id}`)
  plan.value = d.plan
  questions.value = d.questions || []
  record.value = d.record
  questions.value.forEach(q => { if (q.type === 'SINGLE') ansOne[q.id] = undefined; else ansMulti[q.id] = [] })
}
async function submit() {
  const answers = []
  for (const q of questions.value) {
    const opts = parseOpts(q.options)
    if (q.type === 'SINGLE') {
      const i = ansOne[q.id]
      if (i === undefined) return showToast(`请完成第 ${q.seq || ''} 题：${q.content.slice(0, 10)}…`)
      const o = opts[i]
      answers.push({ questionId: q.id, score: o.score || 0, warning: !!o.warning, optionIndex: i })
    } else {
      const sel = ansMulti[q.id] || []
      if (!sel.length) return showToast(`请完成：${q.content.slice(0, 12)}…`)
      let sc = 0, warn = false
      sel.forEach(i => { sc += opts[i].score || 0; if (opts[i].warning) warn = true })
      answers.push({ questionId: q.id, score: sc, warning: warn, optionIndex: sel[0] })
    }
  }
  if (isLate.value && !form.lateReason) return showToast('已超过计划日期，请填写未按时原因')
  submitting.value = true
  try {
    await post(`/api/patient/plans/${route.params.id}/submit`, { answers, ...form })
    showSuccessToast('提交成功')
    await load()
  } catch (e) { showToast(e.message) } finally { submitting.value = false }
}
onMounted(load)
</script>
<style scoped>
.content { padding-bottom: 20px; }
.head { background: #fff; padding: 16px; margin-bottom: 12px; }
.head .tp { font-size: 18px; font-weight: 600; color: #2f9e79; }
.head .meta { font-size: 12px; color: #909399; margin-top: 4px; }
.result-card { background: #fff; margin: 0 12px; border-radius: 12px; padding: 18px; text-align: center; }
.result-card .score { font-size: 32px; font-weight: 700; color: #2f9e79; }
.result-card .score span { font-size: 14px; color: #909399; font-weight: 400; }
.result-card .level { font-size: 14px; margin: 6px 0; }
.q-list, .q-card { background: #fff; margin: 12px; border-radius: 12px; padding: 4px 14px; }
.q-row { padding: 10px 0; border-bottom: 1px solid #f2f3f5; }
.q-text { font-size: 13px; }
.q-score { font-size: 12px; color: #909399; margin-top: 4px; }
.advice { background: #f0f9eb; color: #3d7a2a; margin: 12px; padding: 12px; border-radius: 10px; font-size: 13px; line-height: 1.6; }
.q-card { padding: 14px; }
.q-title { font-weight: 500; margin-bottom: 8px; font-size: 14px; }
.muted { color: #909399; font-size: 12px; }
.loading { display: block; margin: 40px auto; }
</style>
