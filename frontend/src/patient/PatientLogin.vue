<template>
  <div class="pl-wrap">
    <div class="pl-hero">
      <div class="pl-logo">造</div>
      <h2>造口术后随访</h2>
      <p>居家护理 · 随访评估 · 健康宣教 · 在线咨询</p>
    </div>
    <div class="pl-form">
      <van-field v-model="form.username" label="手机号" placeholder="请输入绑定时的手机号" maxlength="11" clearable />
      <van-field v-model="form.password" type="password" label="密码" placeholder="初始密码 123456" />
      <div style="padding: 16px">
        <van-button type="primary" block round :loading="loading" @click="submit">登录</van-button>
        <van-button block round plain type="primary" style="margin-top: 10px" @click="$router.push('/patient/bind-code')">首次使用？患者端生成绑定码</van-button>
      </div>
      <div class="pl-tip">
        <p>未绑定患者请在患者端录入手机号与住院号生成绑定码，出示给医生/护士当面扫码确认。</p>
        <p>绑定成功后，手机号即为登录账号，初始密码 123456。</p>
        <p><a @click="$router.push('/staff/login')">医护 / 科室负责人登录 →</a></p>
        <div v-if="isNative" class="pl-server">
          <p><a @click="showServer = !showServer">服务器设置（{{ server }}）</a></p>
          <div v-if="showServer" class="pl-server-row">
            <input v-model="serverInput" placeholder="http://192.168.x.x:8080" />
            <button type="button" @click="saveServer">保存</button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
<script setup>
import { reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { post, setScope, isNativeApp, getServerBase, setServerBase } from '../api'
import { showToast } from 'vant'

const router = useRouter()
const form = reactive({ username: '', password: '' })
const loading = ref(false)
const isNative = isNativeApp()
const server = ref(getServerBase())
const serverInput = ref(server.value)
const showServer = ref(false)
function saveServer() {
  server.value = setServerBase(serverInput.value)
  serverInput.value = server.value
  showServer.value = false
  showToast('服务器地址已保存')
  setTimeout(() => location.reload(), 300)
}
setScope('patient')
async function submit() {
  if (!form.username || !form.password) return showToast('请输入手机号和密码')
  loading.value = true
  try {
    const data = await post('/api/auth/login', form, 'patient')
    if (data.user.role !== 'PATIENT') { showToast('该账号不是患者账号，请从医护端登录'); return }
    localStorage.setItem('token_patient', data.token)
    localStorage.setItem('user_patient', JSON.stringify(data.user))
    router.replace('/patient')
  } catch (e) { showToast(e.message) } finally { loading.value = false }
}
</script>
<style scoped>
.pl-wrap { min-height: 100%; background: linear-gradient(180deg, #2f9e79 0%, #5cc59b 38%, #f5f7fa 38%); }
.pl-hero { padding: calc(44px + env(safe-area-inset-top)) 24px 26px; color: #fff; }
.pl-logo { width: 46px; height: 46px; border-radius: 12px; background: rgba(255,255,255,.22); display: flex; align-items: center; justify-content: center; font-size: 22px; font-weight: 700; margin-bottom: 12px; }
.pl-hero h2 { margin: 0 0 6px; font-size: 22px; }
.pl-hero p { margin: 0; opacity: .9; font-size: 13px; }
.pl-form { background: #fff; margin: 0 16px; border-radius: 12px; box-shadow: 0 6px 20px rgba(0,0,0,.06); padding: 10px 0 4px; }
.pl-tip { padding: 4px 16px 18px; font-size: 12px; color: #909399; line-height: 1.7; }
.pl-tip a { color: #1989fa; }
.pl-server-row { display: flex; gap: 6px; margin-top: 4px; }
.pl-server-row input { flex: 1; height: 30px; border: 1px solid #dcdfe6; border-radius: 6px; padding: 0 8px; font-size: 12px; }
.pl-server-row button { height: 30px; padding: 0 12px; border: none; border-radius: 6px; background: #1989fa; color: #fff; font-size: 12px; }
</style>
