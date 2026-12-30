<template>
  <div class="bc-wrap">
    <div class="bc-card">
      <template v-if="!code">
        <h2 class="bc-title">生成绑定码</h2>
        <p class="bc-tip">输入建档时的手机号与住院号，生成二维码后请出示给医生/护士当面扫码确认。</p>
        <van-field v-model="form.phone" label="手机号" placeholder="请输入建档手机号" maxlength="11" clearable />
        <van-field v-model="form.inpatientNo" label="住院号" placeholder="请输入住院号" clearable />
        <div class="bc-btn">
          <van-button type="primary" block round :loading="generating" @click="generate">生成绑定码</van-button>
        </div>
        <div class="bc-back" @click="router.push('/patient/login')">已有账号？返回登录</div>
      </template>

      <template v-else-if="bound">
        <div class="bc-done">
          <van-icon name="passed" size="58" color="#07c160" />
          <h2 class="bc-title">绑定成功</h2>
          <p class="bc-tip">已与扫码医护建立一对一绑定。<br />登录账号：{{ form.phone }}，初始密码：123456</p>
          <van-button type="primary" block round @click="router.replace('/patient/login')">前往登录</van-button>
        </div>
      </template>

      <template v-else>
        <h2 class="bc-title">请出示给医生/护士扫码</h2>
        <div class="bc-qr">
          <img v-if="qrDataUrl" :src="qrDataUrl" alt="绑定二维码" />
        </div>
        <div class="bc-code">{{ code }}</div>
        <p class="bc-expire" :class="{ warn: !valid }">
          {{ valid ? `有效期至 ${expireText}，剩余 ${remainText}` : '绑定码已失效，请重新生成' }}
        </p>
        <p class="bc-tip">医护扫码或输入上方 6 位数字码，确认绑定后本页会自动提示成功，请保持页面开启。</p>
        <div class="bc-actions">
          <van-button size="small" round plain type="primary" :loading="generating" @click="generate">重新生成</van-button>
          <van-button size="small" round plain @click="router.push('/patient/login')">返回登录</van-button>
        </div>
      </template>
    </div>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import QRCode from 'qrcode'
import { get, post } from '../api'
import { showToast } from 'vant'

const router = useRouter()
const form = reactive({ phone: '', inpatientNo: '' })
const code = ref('')
const expireAt = ref(null)
const qrDataUrl = ref('')
const valid = ref(true)
const bound = ref(false)
const generating = ref(false)
const now = ref(Date.now())
let timer = null
let poller = null

const remainMs = computed(() => (expireAt.value ? new Date(expireAt.value).getTime() - now.value : 0))
const remainText = computed(() => {
  const s = Math.max(0, Math.floor(remainMs.value / 1000))
  const h = String(Math.floor(s / 3600)).padStart(2, '0')
  const m = String(Math.floor((s % 3600) / 60)).padStart(2, '0')
  const sec = String(s % 60).padStart(2, '0')
  return `${h}:${m}:${sec}`
})
const expireText = computed(() => {
  if (!expireAt.value) return ''
  const d = new Date(expireAt.value)
  return `${d.getMonth() + 1}-${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
})

function stopTimers() {
  if (timer) { clearInterval(timer); timer = null }
  if (poller) { clearInterval(poller); poller = null }
}

function startTimers() {
  timer = setInterval(() => { now.value = Date.now() }, 1000)
  poller = setInterval(async () => {
    if (!code.value) return
    try {
      const s = await get('/api/patient/bind-status', { code: code.value })
      valid.value = !!s?.valid
      if (s?.bound) {
        bound.value = true
        stopTimers()
      }
    } catch (e) { /* 轮询失败忽略，下一轮重试 */ }
  }, 2000)
}

async function generate() {
  if (!/^1[3-9]\d{9}$/.test(form.phone)) return showToast('请输入正确的手机号')
  if (!form.inpatientNo) return showToast('请输入住院号')
  generating.value = true
  try {
    const d = await post('/api/patient/bind-code', { phone: form.phone, inpatientNo: form.inpatientNo })
    code.value = d.code
    expireAt.value = d.expireAt
    now.value = Date.now()
    valid.value = true
    bound.value = false
    qrDataUrl.value = await QRCode.toDataURL(d.qrContent, { width: 220, margin: 1 })
    stopTimers()
    startTimers()
  } catch (e) { showToast(e.message) } finally { generating.value = false }
}

onBeforeUnmount(stopTimers)
</script>

<style scoped>
.bc-wrap { min-height: 100%; background: linear-gradient(180deg, #2f9e79 0%, #5cc59b 30%, #f5f7fa 30%); padding: calc(30px + env(safe-area-inset-top)) 16px 30px; }
.bc-card { max-width: 420px; margin: 0 auto; background: #fff; border-radius: 14px; padding: 24px 10px 20px; box-shadow: 0 8px 24px rgba(0, 0, 0, .08); text-align: center; }
.bc-title { margin: 0 0 8px; font-size: 19px; color: #1f2d3d; }
.bc-tip { margin: 8px 14px 16px; font-size: 12px; color: #909399; line-height: 1.7; }
.bc-btn { padding: 16px 14px 8px; }
.bc-back { font-size: 12px; color: #1989fa; padding: 6px 0 4px; cursor: pointer; }
.bc-qr { width: 220px; height: 220px; margin: 4px auto 10px; border: 1px solid #ebeef5; border-radius: 8px; padding: 6px; box-sizing: content-box; display: flex; align-items: center; justify-content: center; }
.bc-qr img { width: 220px; height: 220px; display: block; }
.bc-code { font-size: 30px; font-weight: 700; letter-spacing: 6px; color: #2f9e79; margin: 4px 0; }
.bc-expire { font-size: 12px; color: #606266; margin: 4px 0 0; }
.bc-expire.warn { color: #ee0a24; font-weight: 600; }
.bc-actions { display: flex; justify-content: center; gap: 12px; padding: 4px 14px 0; }
.bc-done { padding: 16px 14px 8px; }
.bc-done .bc-tip { margin-top: 10px; }
</style>
