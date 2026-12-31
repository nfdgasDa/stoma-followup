<template>
  <div class="p-top">
    <van-nav-bar title="满意度问卷" left-arrow @click-left="goBack" />
    <van-loading v-if="loading" class="loading" />
    <template v-else>
      <van-empty v-if="!push" description="尚未收到满意度问卷，第 6 个月随访完成后会为您推送" />
      <template v-else-if="submitted">
        <div class="submitted">
          <van-icon name="checked" color="#07c160" size="40" />
          <div class="s-title">问卷已提交</div>
          <div class="muted">提交时间 {{ fmtDate(push.submittedAt) }}，提交后不可修改</div>
        </div>
        <div v-for="a in myAnswers" :key="a.questionId" class="q-card">
          <div class="q-title">{{ a.title }}</div>
          <div class="q-ans">{{ a.type === 'SINGLE' ? `${a.label}（${a.score}分）` : (a.text || '未填写') }}</div>
        </div>
      </template>
      <template v-else>
        <div class="intro">感谢您对我院造口随访服务的支持！请根据真实感受作答，您的评价将帮助我们改进服务。提交后不可修改。</div>
        <div v-for="(q, qi) in questions" :key="q.id" class="q-card">
          <div class="q-title">{{ qi + 1 }}. {{ q.title }} <span v-if="q.type === 'SINGLE'" class="req">*</span></div>
          <van-radio-group v-if="q.type === 'SINGLE'" v-model="singles[q.id]">
            <van-cell-group inset>
              <van-cell v-for="o in q.options" :key="o.id" :title="o.label" clickable @click="singles[q.id] = o.id">
                <template #right-icon><van-radio :name="o.id" /></template>
              </van-cell>
            </van-cell-group>
          </van-radio-group>
          <van-field v-else v-model="text" type="textarea" rows="3" placeholder="欢迎写下您的意见与建议（选填）" />
        </div>
        <div style="padding: 16px">
          <van-button type="primary" block round color="#2f9e79" :loading="submitting" @click="submit">提交问卷</van-button>
        </div>
      </template>
    </template>
  </div>
</template>
<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { get, post, fmtDate } from '../api'
import { showSuccessToast, showToast } from 'vant'
import { useGoBack } from './back'
const goBack = useGoBack()

const loading = ref(true)
const push = ref(null)
const questions = ref([])
const singles = reactive({})
const text = ref('')
const submitting = ref(false)

const submitted = computed(() => push.value?.status === 'SUBMITTED')
const myAnswers = computed(() => { try { return JSON.parse(push.value?.answers || '[]') } catch (e) { return [] } })

async function load() {
  loading.value = true
  try {
    const d = await get('/api/patient/survey')
    push.value = d.push
    questions.value = d.questions || []
  } catch (e) {} finally { loading.value = false }
}
async function submit() {
  const answers = []
  for (const q of questions.value) {
    if (q.type === 'SINGLE') {
      if (!singles[q.id]) return showToast(`请完成：${q.title}`)
      answers.push({ questionId: q.id, optionId: singles[q.id] })
    } else {
      answers.push({ questionId: q.id, text: text.value })
    }
  }
  submitting.value = true
  try {
    await post(`/api/patient/survey/${push.value.id}/submit`, { answers })
    showSuccessToast('提交成功，感谢您的评价')
    await load()
  } catch (e) { showToast(e.message) } finally { submitting.value = false }
}
onMounted(load)
</script>
<style scoped>
.intro { font-size: 12px; color: #909399; padding: 12px 16px; line-height: 1.7; }
.q-card { background: #fff; margin: 0 12px 10px; border-radius: 12px; padding: 14px; }
.q-title { font-weight: 500; margin-bottom: 8px; font-size: 14px; }
.req { color: #ee0a24; }
.q-ans { font-size: 13px; color: #2f9e79; }
.submitted { text-align: center; padding: 24px 16px 8px; }
.s-title { font-size: 16px; font-weight: 600; margin: 8px 0 4px; }
.muted { color: #909399; font-size: 12px; }
.loading { display: block; margin: 40px auto; }
</style>
