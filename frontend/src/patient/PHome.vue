<template>
  <van-pull-refresh v-model="refreshing" @refresh="onRefresh" class="pr-wrap">
    <div class="home">
      <div class="hero">
        <div class="hello">您好，{{ patient.name || '患者' }}</div>
        <div class="sub">{{ patient.inpatientNo }} · 出院 {{ surgery?.dischargeDate || '—' }} · {{ surgery?.stomaType || '造口类型未录入' }}</div>
        <div class="next" v-if="nextPlan">
          <div class="next-label">下一个随访</div>
          <div class="next-main">{{ nextPlan.timepoint }} · {{ nextPlan.planDate }}</div>
          <div class="next-mode">{{ modeLabel(nextPlan.mode) }} · {{ statusLabel(nextPlan.status) }}</div>
        </div>
        <div class="next" v-else>
          <div class="next-main">暂无待随访计划</div>
        </div>
      </div>

      <van-grid :column-num="4" :border="false" class="quick">
        <van-grid-item icon="notes-o" text="随访计划" to="/patient/plans" />
        <van-grid-item icon="bookmark-o" text="健康宣教" to="/patient/edu" />
        <van-grid-item icon="chat-o" text="在线咨询" to="/patient/consult" />
        <van-grid-item icon="bar-chart-o" text="康复报告" to="/patient/report" />
        <van-grid-item icon="friends-o" text="公益活动" to="/patient/activities" />
        <van-grid-item icon="star-o" text="满意度问卷" to="/patient/survey" />
        <van-grid-item icon="phone-o" text="联系医护" @click="callStaff" />
        <van-grid-item icon="warning-o" text="急症提醒" @click="emergency" />
      </van-grid>

      <div v-if="installVisible" class="install-card" @click="onInstall">
        <van-icon name="down" size="22" color="#2f9e79" />
        <div class="ic-text">
          <b>添加到主屏幕</b>
          <span>{{ pwa.isIOS ? '点击浏览器「分享」→「添加到主屏幕」' : '像 App 一样打开，随访提醒更方便' }}</span>
        </div>
        <van-button v-if="!pwa.isIOS" size="small" type="primary" round color="#2f9e79">添加</van-button>
      </div>

      <div class="card-box">
        <div class="box-title">随访完成情况</div>
        <div class="progress-row">
          <van-progress :percentage="donePct" stroke-width="8" color="#2f9e79" />
          <span class="pct">{{ doneCount }}/{{ plans.length }}</span>
        </div>
        <div class="box-tip">按时随访有助于及时发现造口并发症，请留意待办提醒。</div>
      </div>

      <div class="card-box">
        <div class="box-title">最新宣教</div>
        <div v-if="articles.length === 0" class="box-tip">暂无已发布宣教内容</div>
        <div v-for="a in articles" :key="a.id" class="art-row" @click="$router.push('/patient/edu/' + a.id)">
          <van-tag v-if="a.pinned" type="warning" style="margin-right:6px">置顶</van-tag>
          <span class="art-title">{{ a.title }}</span>
          <span v-if="a.read" class="muted">已读</span>
          <van-icon v-else name="dot" color="#ee0a24" />
        </div>
      </div>
    </div>
  </van-pull-refresh>
</template>
<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { get } from '../api'
import { pwa, promptInstall, showInstallEntry } from '../pwa'
import { showDialog, showToast } from 'vant'

const router = useRouter()
const patient = reactive({})
const surgery = ref(null)
const plans = ref([])
const articles = ref([])
const refreshing = ref(false)
const installVisible = computed(() => showInstallEntry())

const nextPlan = computed(() => plans.value.find(p => p.status !== 'DONE'))
const doneCount = computed(() => plans.value.filter(p => p.status === 'DONE').length)
const donePct = computed(() => plans.value.length ? Math.round(doneCount.value * 100 / plans.value.length) : 0)
const modeLabel = m => ({ PHONE: '电话随访', ONLINE: '网络随访', CLINIC: '门诊随访' }[m] || m)
const statusLabel = s => ({ PENDING: '待随访', DONE: '已完成', OVERDUE: '已逾期', RISK: '失访风险' }[s] || s)

function callStaff() {
  showDialog({ title: '联系医护', message: '请拨打造口治疗室电话，或在「咨询」页申请人工服务，医护人员会在工作时间内回复您。', confirmButtonText: '去咨询' })
    .then(() => router.push('/patient/consult'))
}
function emergency() {
  showDialog({ title: '急症提醒', message: '若出现造口大出血、发黑、剧烈腹痛、晕厥等情况，请立即就医或拨打 120，不要等待线上回复。', confirmButtonText: '我知道了' })
}
async function onInstall() {
  if (pwa.isIOS) {
    showDialog({ title: '添加到主屏幕', message: '点击浏览器底部「分享」按钮，选择「添加到主屏幕」，即可像 App 一样打开。', confirmButtonText: '我知道了' })
    return
  }
  const outcome = await promptInstall()
  if (outcome === 'accepted') showToast('已添加到主屏幕')
}

async function load() {
  const d = await get('/api/patient/me')
  Object.assign(patient, d.patient)
  plans.value = d.plans || []
  const detail = await get(`/api/patients/${d.patient.id}`).catch(() => null)
  surgery.value = detail?.surgery || null
  articles.value = (await get('/api/patient/edu/articles')).slice(0, 3)
}
async function onRefresh() {
  try {
    await load()
    showToast('刷新成功')
  } catch (e) {
    showToast(e.message || '刷新失败')
  } finally {
    refreshing.value = false
  }
}
onMounted(async () => {
  try { await load() } catch (e) { console.warn(e.message) }
})
</script>
<style scoped>
.pr-wrap { min-height: calc(100vh - 62px); }
.home { min-height: calc(100vh - 62px); }
.hero { background: linear-gradient(150deg, #2f9e79, #47b98d); color: #fff; padding: 26px 18px 20px; border-radius: 0 0 22px 22px; }
.hello { font-size: 20px; font-weight: 600; }
.sub { font-size: 12px; opacity: .9; margin-top: 4px; }
.next { background: rgba(255,255,255,.18); border-radius: 12px; padding: 12px 14px; margin-top: 16px; }
.next-label { font-size: 12px; opacity: .85; }
.next-main { font-size: 17px; font-weight: 600; margin-top: 2px; }
.next-mode { font-size: 12px; opacity: .9; margin-top: 2px; }
.quick { margin: -8px 10px 0; border-radius: 12px; overflow: hidden; position: relative; top: -6px; }
.install-card { display: flex; align-items: center; gap: 10px; background: #eaf7f1; border: 1px solid #cdeadd; border-radius: 12px; margin: 6px 12px 0; padding: 12px 14px; }
.ic-text { flex: 1; display: flex; flex-direction: column; gap: 2px; }
.ic-text b { font-size: 14px; color: #1f2d3d; }
.ic-text span { font-size: 12px; color: #6b7a72; }
.card-box { background: #fff; border-radius: 12px; margin: 12px; padding: 14px; }
.box-title { font-weight: 600; margin-bottom: 10px; }
.box-tip { font-size: 12px; color: #909399; margin-top: 8px; }
.progress-row { display: flex; align-items: center; gap: 10px; }
.progress-row .van-progress { flex: 1; }
.pct { font-size: 13px; color: #2f9e79; font-weight: 600; }
.art-row { display: flex; align-items: center; gap: 6px; padding: 8px 0; border-bottom: 1px solid #f2f3f5; font-size: 14px; }
.art-title { flex: 1; }
.muted { color: #909399; font-size: 12px; }
</style>
