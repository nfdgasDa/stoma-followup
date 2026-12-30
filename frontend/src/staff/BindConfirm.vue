<template>
  <div class="bind-page">
    <div class="bind-card">
      <div class="bind-head">
        <div>
          <div class="title">扫码确认绑定</div>
          <div class="muted">患者出示绑定码后，由医生/护士在此确认，形成一对一绑定</div>
        </div>
        <el-button link type="primary" @click="goBack">返回系统</el-button>
      </div>

      <div v-if="success" class="ok">
        <el-result icon="success" title="绑定成功" :sub-title="`${success.patientName} 已与您绑定，登录账号 ${success.username}，初始密码 123456`">
          <template #extra>
            <el-button type="primary" @click="router.push('/staff/patients')">查看患者档案</el-button>
            <el-button @click="resetAll">继续绑定下一位</el-button>
          </template>
        </el-result>
      </div>

      <template v-else>
        <div v-if="preview" v-loading="loading" class="preview">
          <el-descriptions :column="1" border>
            <el-descriptions-item label="患者姓名">{{ preview.name }}</el-descriptions-item>
            <el-descriptions-item label="性别 / 年龄">{{ preview.gender === 'F' ? '女' : '男' }} / {{ preview.age || '-' }} 岁</el-descriptions-item>
            <el-descriptions-item label="住院号">{{ preview.inpatientNo }}</el-descriptions-item>
            <el-descriptions-item label="手机号">{{ preview.phoneMasked }}</el-descriptions-item>
            <el-descriptions-item label="绑定码">{{ preview.code }}</el-descriptions-item>
            <el-descriptions-item label="有效期至">{{ fmtDate(preview.expireAt) }}</el-descriptions-item>
          </el-descriptions>
          <div class="muted mt12">确认后患者将与当前登录医护建立唯一生效绑定，并创建患者端登录账号（手机号为账号，初始密码 123456）。</div>
          <div class="mt12">
            <el-button type="primary" :loading="confirming" @click="confirm">确认绑定</el-button>
            <el-button @click="resetAll">取消</el-button>
          </div>
        </div>

        <div v-else class="entry">
          <div v-if="error" class="err">{{ error }}</div>
          <div class="muted">未识别到有效二维码，可手动输入患者出示的 6 位绑定码：</div>
          <div class="flex gap8 mt12">
            <el-input v-model="manualCode" maxlength="6" placeholder="6 位绑定码" style="max-width:220px" @keyup.enter="loadPreview" />
            <el-button type="primary" :loading="loading" @click="loadPreview">查询</el-button>
          </div>
        </div>
      </template>
    </div>
  </div>
</template>

<script setup>
import { onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { get, post, fmtDate } from '../api'
import { ElMessage } from 'element-plus'

const route = useRoute()
const router = useRouter()
const manualCode = ref('')
const loading = ref(false)
const confirming = ref(false)
const error = ref('')
const preview = ref(null)
const success = ref(null)

function goBack() {
  router.push('/staff')
}

function resetAll() {
  preview.value = null
  success.value = null
  error.value = ''
  if (!route.query.code) manualCode.value = ''
}

async function loadPreview() {
  const c = String(route.query.code || manualCode.value || '').trim()
  if (!/^\d{6}$/.test(c)) { error.value = '请输入 6 位数字绑定码'; return }
  loading.value = true
  error.value = ''
  try {
    preview.value = await get('/api/bind/preview', { code: c })
  } catch (e) {
    preview.value = null
    error.value = e.message
  } finally {
    loading.value = false
  }
}

async function confirm() {
  if (!preview.value) return
  confirming.value = true
  try {
    const d = await post('/api/bind/confirm', { code: preview.value.code })
    success.value = d
    preview.value = null
    ElMessage.success('绑定成功')
  } catch (e) {
    ElMessage.error(e.message)
    error.value = e.message
    preview.value = null
  } finally {
    confirming.value = false
  }
}

onMounted(() => {
  if (route.query.code) loadPreview()
  else manualCode.value = ''
})
</script>

<style scoped>
.bind-page { min-height: 100%; display: flex; align-items: flex-start; justify-content: center; background: #f0f4f8; padding: 24px 12px; }
.bind-card { width: 100%; max-width: 480px; background: #fff; border-radius: 12px; padding: 20px; box-shadow: 0 8px 26px rgba(31, 45, 61, .08); }
.bind-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; margin-bottom: 16px; }
.bind-head .title { font-size: 18px; font-weight: 700; margin-bottom: 4px; }
.entry .err, .err { color: #f56c6c; font-size: 13px; margin-bottom: 10px; line-height: 1.6; }
</style>
