<template>
  <div class="login-wrap">
    <div class="login-box">
      <h2>造口术后随访管理系统</h2>
      <p class="muted">医护 / 科室负责人端</p>
      <el-form @submit.prevent="submit" label-position="top">
        <el-form-item label="账号">
          <el-input v-model="form.username" placeholder="如 admin / doctor1" size="large" />
        </el-form-item>
        <el-form-item label="密码">
          <el-input v-model="form.password" type="password" show-password placeholder="初始密码 123456" size="large" @keyup.enter="submit" />
        </el-form-item>
        <el-form-item label="验证码">
          <div class="captcha-row">
            <el-input v-model="form.captchaCode" placeholder="请计算图片中的算式" size="large" maxlength="3" @keyup.enter="submit" />
            <img v-if="captcha.image" :src="captcha.image" :data-question="captcha.question" class="captcha-img" alt="图形验证码" title="点击刷新验证码" @click="loadCaptcha" />
          </div>
        </el-form-item>
        <el-button type="primary" size="large" style="width:100%" :loading="loading" @click="submit">登录</el-button>
      </el-form>
      <div class="muted mt12">演示账号：admin / 123456（科室负责人），doctor1 / 123456（医护）</div>
      <div v-if="isNative" class="mt12 server-box">
        <el-link type="info" @click="showServer = !showServer">服务器设置（{{ server }}）</el-link>
        <div v-if="showServer" class="server-row">
          <el-input v-model="serverInput" size="small" placeholder="http://192.168.x.x:8080" />
          <el-button size="small" type="primary" @click="saveServer">保存</el-button>
        </div>
      </div>
      <div class="mt12"><el-link type="primary" @click="$router.push('/patient/login')">我是患者，前往患者端 →</el-link></div>
    </div>
  </div>
</template>
<script setup>
import { reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { get, post, setScope, isNativeApp, getServerBase, setServerBase } from '../api'
import { ElMessage } from 'element-plus'

const route = useRoute()
const router = useRouter()
const form = reactive({ username: 'admin', password: '123456', captchaCode: '' })
const captcha = reactive({ captchaId: '', question: '', image: '' })
async function loadCaptcha() {
  form.captchaCode = ''
  try {
    const d = await get('/api/auth/captcha', null, 'staff')
    captcha.captchaId = d.captchaId; captcha.question = d.question; captcha.image = d.image
  } catch (e) { captcha.image = '' }
}
const loading = ref(false)
const isNative = isNativeApp()
const server = ref(getServerBase())
const serverInput = ref(server.value)
const showServer = ref(false)
function saveServer() {
  server.value = setServerBase(serverInput.value)
  serverInput.value = server.value
  showServer.value = false
  ElMessage.success('服务器地址已保存')
  setTimeout(() => location.reload(), 300)
}
setScope('staff')
loadCaptcha()
async function submit() {
  if (!form.username || !form.password) return ElMessage.warning('请输入账号和密码')
  if (!form.captchaCode) return ElMessage.warning('请输入图形验证码')
  loading.value = true
  try {
    const data = await post('/api/auth/login', { username: form.username, password: form.password, captchaId: captcha.captchaId, captchaCode: form.captchaCode }, 'staff')
    localStorage.setItem('token_staff', data.token)
    localStorage.setItem('user_staff', JSON.stringify(data.user))
    if (data.user.role === 'PATIENT') { ElMessage.warning('患者账号请从患者端登录'); return }
    ElMessage.success('登录成功')
    const redirect = typeof route.query.redirect === 'string' ? route.query.redirect : ''
    router.replace(redirect.startsWith('/staff') ? redirect : '/staff')
  } catch (e) { ElMessage.error(e.message); loadCaptcha() } finally { loading.value = false }
}
</script>
<style scoped>
.login-wrap { min-height: 100%; display: flex; align-items: center; justify-content: center; background: linear-gradient(135deg, #e8f2ff, #f5f7fa); }
.login-box { width: 380px; background: #fff; padding: 32px 30px; border-radius: 12px; box-shadow: 0 8px 30px rgba(64,158,255,.12); }
.login-box h2 { margin: 0 0 4px; font-size: 20px; text-align: center; }
.login-box > p { text-align: center; margin: 0 0 18px; }
.server-row { display: flex; gap: 8px; margin-top: 8px; }
.captcha-row { display: flex; gap: 10px; width: 100%; align-items: center; }
.captcha-img { width: 120px; height: 40px; border-radius: 6px; cursor: pointer; flex-shrink: 0; border: 1px solid #e4e7ed; }
@media (max-width: 768px) {
  .login-wrap { padding: 16px; }
  .login-box { width: 100%; max-width: 380px; padding: 24px 20px; }
}
</style>
