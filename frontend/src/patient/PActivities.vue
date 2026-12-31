<template>
  <div class="p-top">
    <van-nav-bar title="公益活动" left-arrow @click-left="goBack" />
    <div v-if="loaded && list.length === 0"><van-empty description="暂无进行中的公益活动" /></div>
    <div v-for="it in list" :key="it.activity.id" class="act-card">
      <div class="title">
        {{ it.activity.title }}
        <van-tag :type="it.activity.status === 'OPEN' ? 'success' : 'warning'">{{ it.activity.status === 'OPEN' ? '报名中' : it.activity.status === 'CLOSED' ? '已截止' : '已结束' }}</van-tag>
      </div>
      <div class="row"><van-icon name="clock-o" /> {{ fmtDate(it.activity.startTime) }}</div>
      <div class="row"><van-icon name="location-o" /> {{ it.activity.location }}</div>
      <div class="row"><van-icon name="friends-o" /> 剩余名额 {{ it.remaining }} / {{ it.activity.quota }}</div>
      <div class="desc">{{ it.activity.description }}</div>
      <div v-if="it.activity.result" class="result">
        <div class="result-title">活动成果展示</div>
        <div class="result-body">{{ it.activity.result }}</div>
      </div>
      <div class="foot">
        <template v-if="it.signed">
          <van-button size="small" round disabled>已报名</van-button>
          <span class="muted">报名信息：{{ it.mySignup?.name }} {{ mask(it.mySignup?.phone) }}</span>
        </template>
        <van-button v-else-if="it.activity.status === 'OPEN' && it.remaining > 0" size="small" round type="primary" color="#2f9e79" @click="openSignup(it)">立即报名</van-button>
        <span v-else class="muted">{{ it.remaining === 0 ? '名额已满' : '报名已截止' }}</span>
      </div>
    </div>

    <van-popup v-model:show="popup" position="bottom" round>
      <div class="pop-title">活动报名</div>
      <van-cell-group inset>
        <van-field v-model="form.name" label="姓名" placeholder="请输入姓名" />
        <van-field v-model="form.phone" label="手机号" type="tel" maxlength="11" placeholder="用于活动通知" />
      </van-cell-group>
      <div class="muted" style="padding: 8px 26px">姓名与手机号已按您的绑定信息自动带出，可修改</div>
      <div style="padding: 16px">
        <van-button type="primary" block round color="#2f9e79" :loading="submitting" @click="submit">确认报名</van-button>
      </div>
    </van-popup>
  </div>
</template>
<script setup>
import { onMounted, reactive, ref } from 'vue'
import { get, post, fmtDate } from '../api'
import { showSuccessToast, showToast } from 'vant'
import { useGoBack } from './back'
const goBack = useGoBack()

const list = ref([])
const loaded = ref(false)
const popup = ref(false)
const submitting = ref(false)
const form = reactive({ name: '', phone: '' })
const current = ref(null)

const mask = p => p && p.length >= 7 ? p.slice(0, 3) + '****' + p.slice(-4) : p
async function load() {
  try { list.value = await get('/api/patient/activities') } catch (e) {} finally { loaded.value = true }
}
function openSignup(it) {
  current.value = it
  form.name = it.mySignup?.name || ''
  form.phone = it.mySignup?.phone || ''
  if (!form.name) {
    const u = JSON.parse(localStorage.getItem('user_patient') || '{}')
    form.name = u.realName || ''
    form.phone = u.username || ''
  }
  popup.value = true
}
async function submit() {
  if (!form.name.trim()) return showToast('请填写姓名')
  if (!/^1[3-9]\d{9}$/.test(form.phone)) return showToast('请填写正确的手机号')
  submitting.value = true
  try {
    await post(`/api/patient/activities/${current.value.activity.id}/signup`, { ...form })
    showSuccessToast('报名成功')
    popup.value = false
    load()
  } catch (e) { showToast(e.message) } finally { submitting.value = false }
}
onMounted(load)
</script>
<style scoped>
.act-card { background: #fff; border-radius: 12px; margin: 12px; padding: 14px; }
.result { margin-top: 10px; background: #f3faf6; border-radius: 8px; padding: 10px; }
.result-title { font-size: 12px; font-weight: 600; color: #2f9e79; margin-bottom: 4px; }
.result-body { font-size: 13px; color: #4a5a52; line-height: 1.7; white-space: pre-wrap; }
.act-card .title { font-weight: 600; font-size: 15px; display: flex; align-items: center; gap: 6px; margin-bottom: 8px; }
.act-card .row { font-size: 13px; color: #606266; margin: 4px 0; display: flex; align-items: center; gap: 6px; }
.act-card .desc { font-size: 13px; color: #909399; margin: 8px 0; line-height: 1.6; }
.act-card .foot { display: flex; align-items: center; gap: 10px; margin-top: 8px; }
.muted { color: #909399; font-size: 12px; }
.pop-title { text-align: center; font-weight: 600; padding: 16px; }
</style>
