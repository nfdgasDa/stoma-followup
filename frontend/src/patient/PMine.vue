<template>
  <div>
    <div class="profile">
      <div class="avatar">{{ (patient.name || '患')[0] }}</div>
      <div>
        <div class="name">{{ patient.name || '患者' }}</div>
        <div class="sub">{{ patient.inpatientNo }} · {{ patient.gender === 'F' ? '女' : '男' }} · {{ patient.age || '—' }} 岁</div>
      </div>
    </div>
    <van-cell-group inset style="margin-top: 12px">
      <van-cell title="我的随访计划" icon="notes-o" is-link to="/patient/plans" />
      <van-cell title="个人康复报告" icon="bar-chart-o" is-link to="/patient/report" />
      <van-cell title="公益活动报名" icon="friends-o" is-link to="/patient/activities" />
      <van-cell title="满意度问卷" icon="star-o" is-link to="/patient/survey" />
      <van-cell title="健康宣教" icon="bookmark-o" is-link to="/patient/edu" />
    </van-cell-group>
    <div style="padding: 20px 16px">
      <van-button block round plain type="danger" @click="logout">退出登录</van-button>
    </div>
    <div class="tip">如手机号或个人信息有误，请联系您的医护人员修改。</div>
  </div>
</template>
<script setup>
import { onMounted, reactive } from 'vue'
import { useRouter } from 'vue-router'
import { get, post, setScope } from '../api'

const router = useRouter()
const patient = reactive({})
onMounted(async () => {
  try { const d = await get('/api/patient/me'); Object.assign(patient, d.patient) } catch (e) {}
})
async function logout() {
  try { await post('/api/auth/logout', {}, 'patient') } catch (e) {}
  localStorage.removeItem('token_patient'); localStorage.removeItem('user_patient')
  setScope('patient')
  router.replace('/patient/login')
}
</script>
<style scoped>
.profile { background: linear-gradient(150deg, #2f9e79, #47b98d); color: #fff; padding: 26px 18px; display: flex; align-items: center; gap: 14px; }
.avatar { width: 52px; height: 52px; border-radius: 50%; background: rgba(255,255,255,.25); display: flex; align-items: center; justify-content: center; font-size: 22px; font-weight: 700; }
.name { font-size: 18px; font-weight: 600; }
.sub { font-size: 12px; opacity: .9; margin-top: 4px; }
.tip { text-align: center; font-size: 12px; color: #909399; padding: 0 20px; }
</style>
