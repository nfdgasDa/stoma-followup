<template>
  <div class="bind-page">
    <div class="bind-card">
      <div class="bind-head">
        <div>
          <div class="title">扫码确认绑定</div>
          <div class="muted">患者出示绑定码，由医生/护士扫码确认，形成一对一绑定</div>
        </div>
        <el-button link type="primary" @click="goBack">返回系统</el-button>
      </div>

      <!-- 绑定成功 -->
      <div v-if="success" class="ok-box">
        <div class="ok-ic">✓</div>
        <div class="ok-title">绑定成功</div>
        <div class="ok-sub">{{ success.patientName }} 已与您绑定</div>
        <div class="info-row"><span class="k">登录账号</span><span class="v">{{ success.username }}</span></div>
        <div class="info-row"><span class="k">初始密码</span><span class="v">123456</span></div>
        <el-button type="primary" class="primary-btn" @click="router.push('/staff/patients')">查看患者档案</el-button>
        <el-button class="ghost-btn" @click="resetAll">继续绑定下一位</el-button>
      </div>

      <!-- 患者预览 -->
      <div v-else-if="preview" v-loading="loading" class="preview">
        <div class="info-row"><span class="k">患者姓名</span><span class="v">{{ preview.name }}</span></div>
        <div class="info-row"><span class="k">性别 / 年龄</span><span class="v">{{ preview.gender === 'F' ? '女' : '男' }} / {{ preview.age || '-' }} 岁</span></div>
        <div class="info-row"><span class="k">住院号</span><span class="v">{{ preview.inpatientNo }}</span></div>
        <div class="info-row"><span class="k">手机号</span><span class="v">{{ preview.phoneMasked }}</span></div>
        <div class="info-row"><span class="k">绑定码</span><span class="v mono">{{ preview.code }}</span></div>
        <div class="info-row"><span class="k">有效期至</span><span class="v">{{ fmtDate(preview.expireAt) }}</span></div>
        <div class="muted mt12">确认后患者将与当前登录医护建立唯一生效绑定，并创建患者端登录账号（手机号为账号，初始密码 123456）。</div>
        <el-button type="primary" class="primary-btn" :loading="confirming" @click="confirm">确认绑定</el-button>
        <el-button class="ghost-btn" @click="resetAll">取消</el-button>
      </div>

      <!-- 扫码 / 输码入口 -->
      <div v-else class="entry">
        <button type="button" class="scan-btn" @click="startScan">
          <span class="scan-ico">⌗</span>
          <span>扫一扫患者二维码</span>
        </button>
        <div class="muted tip">患者手机打开患者端“生成绑定码”出示二维码；也可以让医护用手机系统相机扫描二维码直接打开本页。</div>

        <div v-if="error" class="err">{{ error }}</div>

        <div class="manual">
          <div class="manual-label">或手动输入患者出示的 6 位绑定码</div>
          <div class="manual-row">
            <el-input v-model="manualCode" class="code-input" maxlength="6" inputmode="numeric" placeholder="6 位数字" @keyup.enter="loadPreview()" />
            <el-button type="primary" class="query-btn" :loading="loading" @click="loadPreview()">查询</el-button>
          </div>
        </div>
      </div>
    </div>

    <!-- 全屏扫码层 -->
    <div v-if="scanning" class="scan-layer">
      <div class="scan-head">
        <span>扫一扫患者二维码</span>
        <button type="button" class="scan-close" @click="stopScan">关闭</button>
      </div>
      <div id="scan-reader" class="scan-reader"></div>
      <div class="scan-tip">{{ scanTip }}</div>
    </div>
  </div>
</template>

<script setup>
import { nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Html5Qrcode } from 'html5-qrcode'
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

const scanning = ref(false)
const scanTip = ref('')
let scanner = null
let handling = false

function goBack() {
  router.push('/staff')
}

function clearQuery() {
  if (route.query.code) router.replace({ path: '/staff/bind' })
}

function resetAll() {
  stopScan()
  preview.value = null
  success.value = null
  error.value = ''
  manualCode.value = ''
  clearQuery()
}

// 从二维码内容中提取 6 位绑定码：支持 https://.../staff/bind?code=123456 或纯数字内容
function extractCode(text) {
  const s = String(text || '').trim()
  const m = s.match(/[?&]code=(\d{6})/)
  if (m) return m[1]
  const d = s.match(/(?:^|\D)(\d{6})(?:\D|$)/)
  return d ? d[1] : ''
}

async function cleanupScanner() {
  const s = scanner
  scanner = null
  if (!s) return
  try { if (s.isScanning) await s.stop() } catch (e) {}
  try { s.clear() } catch (e) {}
}

async function stopScan() {
  scanning.value = false
  await cleanupScanner()
}

async function startScan() {
  error.value = ''
  const secure = window.isSecureContext !== false
  if (!secure || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    error.value = '当前页面不是 HTTPS（或浏览器不支持调用摄像头），无法在页面内扫码：请用手机系统相机/微信扫一扫直接打开患者二维码链接，或手动输入 6 位绑定码。'
    return
  }
  handling = false
  scanning.value = true
  scanTip.value = '正在启动摄像头…'
  await nextTick()
  try {
    scanner = new Html5Qrcode('scan-reader', { verbose: false })
    await scanner.start(
      { facingMode: 'environment' },
      {
        fps: 10,
        qrbox: (w, h) => {
          const size = Math.floor(Math.min(w, h) * 0.68)
          return { width: size, height: size }
        }
      },
      onScanSuccess,
      () => {}
    )
    scanTip.value = '将患者二维码放入框内，识别后自动加载患者信息'
  } catch (e) {
    console.warn('start scan failed', e?.message || e)
    await cleanupScanner()
    scanning.value = false
    error.value = '无法打开摄像头（可能未授权或设备无摄像头）：请用手机系统相机扫码，或手动输入 6 位绑定码。'
  }
}

async function onScanSuccess(decodedText) {
  if (handling) return
  const c = extractCode(decodedText)
  if (!c) {
    scanTip.value = '未识别到有效绑定码，请对准患者出示的二维码'
    return
  }
  handling = true
  await stopScan()
  manualCode.value = c
  clearQuery()
  await loadPreview(c)
}

async function loadPreview(codeArg) {
  const raw = typeof codeArg === 'string' ? codeArg : manualCode.value
  const c = String(raw || '').trim()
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
    clearQuery()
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
  const c = String(route.query.code || '').trim()
  if (/^\d{6}$/.test(c)) {
    manualCode.value = c
    loadPreview(c)
  }
})

onBeforeUnmount(() => { stopScan() })
</script>

<style scoped>
.bind-page { min-height: 100%; display: flex; align-items: flex-start; justify-content: center; background: #f0f4f8; padding: 24px 12px; }
.bind-card { width: 100%; max-width: 480px; background: #fff; border-radius: 14px; padding: 20px; box-shadow: 0 8px 26px rgba(31, 45, 61, .08); }
.bind-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; margin-bottom: 16px; }
.bind-head .title { font-size: 18px; font-weight: 700; margin-bottom: 4px; }
.muted.tip { margin-top: 10px; line-height: 1.6; }

/* 扫一扫主按钮 */
.scan-btn { width: 100%; height: 54px; border: none; border-radius: 12px; background: linear-gradient(135deg, #409eff, #2a7de1); color: #fff; font-size: 17px; font-weight: 600; display: flex; align-items: center; justify-content: center; gap: 8px; cursor: pointer; box-shadow: 0 6px 16px rgba(64, 158, 255, .32); }
.scan-btn:active { transform: scale(.99); }
.scan-ico { font-size: 22px; line-height: 1; }

.err { color: #f56c6c; background: #fef0f0; border: 1px solid #fde2e2; border-radius: 8px; padding: 10px 12px; font-size: 13px; line-height: 1.6; margin-top: 12px; }

/* 手动输码 */
.manual { margin-top: 16px; border-top: 1px dashed #ebeef5; padding-top: 14px; }
.manual-label { font-size: 13px; color: #606266; margin-bottom: 8px; }
.manual-row { display: flex; gap: 8px; }
.code-input { flex: 1; }
.code-input :deep(.el-input__inner) { height: 46px; font-size: 20px; letter-spacing: 6px; text-align: center; font-family: Consolas, Menlo, monospace; }
.query-btn { height: 46px; padding: 0 20px; }

/* 信息行 / 按钮 */
.info-row { display: flex; justify-content: space-between; align-items: center; gap: 12px; padding: 12px 0; border-bottom: 1px solid #f0f2f5; font-size: 14px; }
.info-row .k { color: #909399; flex-shrink: 0; }
.info-row .v { font-weight: 600; color: #1f2d3d; text-align: right; word-break: break-all; }
.primary-btn { width: 100%; height: 46px; font-size: 16px; margin-top: 16px; }
.ghost-btn { width: 100%; height: 44px; font-size: 15px; margin: 10px 0 0 !important; }

/* 成功页 */
.ok-box { text-align: center; padding-top: 8px; }
.ok-ic { width: 56px; height: 56px; line-height: 56px; border-radius: 50%; background: #f0f9eb; color: #67c23a; font-size: 30px; font-weight: 700; margin: 0 auto 10px; }
.ok-title { font-size: 20px; font-weight: 700; }
.ok-sub { color: #606266; font-size: 14px; margin: 4px 0 14px; }
.ok-box .info-row { text-align: left; }

/* 全屏扫码层 */
.scan-layer { position: fixed; inset: 0; z-index: 3000; background: #000; color: #fff; display: flex; flex-direction: column; }
.scan-head { height: 52px; padding: 0 14px; display: flex; align-items: center; justify-content: space-between; font-size: 16px; font-weight: 600; flex-shrink: 0; }
.scan-close { background: rgba(255, 255, 255, .16); color: #fff; border: none; border-radius: 16px; padding: 7px 16px; font-size: 14px; cursor: pointer; }
.scan-reader { flex: 1; min-height: 0; width: 100%; overflow: hidden; }
.scan-tip { padding: 14px 20px calc(20px + env(safe-area-inset-bottom, 0)); text-align: center; font-size: 14px; color: rgba(255, 255, 255, .86); flex-shrink: 0; }

@media (max-width: 768px) {
  .bind-page { padding: 0; background: #fff; }
  .bind-card { max-width: none; border-radius: 0; box-shadow: none; padding: 16px 16px 28px; min-height: 100vh; }
}
</style>
