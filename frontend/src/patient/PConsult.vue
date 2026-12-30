<template>
  <div class="consult">
    <van-nav-bar title="在线咨询" />
    <van-tabs v-model:active="tab" color="#2f9e79" title-active-color="#2f9e79">
      <van-tab title="智能问答" name="ai">
        <div class="chat">
          <div v-for="(m, i) in msgs" :key="i" class="msg" :class="m.role">
            <div class="bubble" :class="{ emergency: m.emergency, warn: m.needHuman && !m.emergency }">
              <div class="text">{{ m.text }}</div>
              <div v-if="m.sources && m.sources.length" class="sources">
                <div class="src-title">参考依据</div>
                <div v-for="s in m.sources" :key="s.id" class="src-row">
                  《{{ s.title }}》 <span class="muted">{{ s.source }} · 更新 {{ fmtDay(s.updatedAt) }}</span>
                </div>
              </div>
              <div v-if="m.needHuman" class="human-btn">
                <van-button size="small" type="danger" round @click="openTicket(m)">{{ m.emergency ? '申请人工服务' : '申请人工咨询' }}</van-button>
              </div>
            </div>
          </div>
        </div>
        <div class="input-bar">
          <van-field v-model="question" placeholder="描述您的疑问，如：造口袋多久换一次" @keyup.enter="ask" />
          <van-button type="primary" color="#2f9e79" :loading="asking" @click="ask">发送</van-button>
        </div>
        <div class="ai-tip">智能答复基于科室已发布知识生成，仅供参考，不替代医生诊断。急症请立即就医或拨打 120。</div>
      </van-tab>

      <van-tab title="人工咨询" name="human">
        <div style="padding: 12px">
          <van-button type="primary" block round color="#2f9e79" @click="openTicket()">发起人工咨询</van-button>
        </div>
        <div v-if="tickets.length === 0"><van-empty description="暂无人工咨询记录" /></div>
        <div v-for="t in tickets" :key="t.id" class="ticket">
          <div class="t-head">
            <van-tag v-if="t.emergency" type="danger">急症</van-tag>
            <van-tag plain>{{ t.type }}</van-tag>
            <span class="grow" />
            <van-tag :type="t.status === 'REPLIED' ? 'success' : t.status === 'TIMEOUT' ? 'danger' : 'warning'">{{ stLabel(t.status) }}</van-tag>
          </div>
          <div class="t-desc">{{ t.description }}</div>
          <div class="t-time">提交时间 {{ fmtDate(t.createdAt) }} · 响应时限 {{ fmtDate(t.dueAt) }}</div>
          <div v-if="t.reply" class="reply"><b>医护回复：</b>{{ t.reply }}<div class="muted">{{ fmtDate(t.repliedAt) }}</div></div>
          <div v-else class="pending-tip">{{ t.status === 'TIMEOUT' ? '已超时，已提醒科室负责人处理' : '已提醒主管医护，请耐心等待回复' }}</div>
        </div>
      </van-tab>
    </van-tabs>

    <van-popup v-model:show="popup" position="bottom" round :style="{ paddingBottom: '20px' }">
      <div class="pop-title">{{ emergencyFlag ? '申请人工服务（急症优先）' : '申请人工咨询' }}</div>
      <van-cell-group inset>
        <van-field label="问题类型" readonly is-link :model-value="ticketForm.type" placeholder="请选择" @click="typeShow = true" />
        <van-field v-model="ticketForm.description" type="textarea" rows="3" label="问题描述" placeholder="请描述您的症状或疑问（必填）" />
      </van-cell-group>
      <div style="padding: 16px">
        <van-button type="primary" block round color="#2f9e79" @click="submitTicket">提交</van-button>
      </div>
    </van-popup>
    <van-action-sheet v-model:show="typeShow" :actions="types.map(t => ({ name: t, value: t }))" cancel-text="取消" @select="onSelectType" />
  </div>
</template>
<script setup>
import { onMounted, reactive, ref } from 'vue'
import { get, post, fmtDate, fmtDay } from '../api'
import { showSuccessToast, showToast } from 'vant'

const tab = ref('ai')
const msgs = ref([{ role: 'ai', text: '您好！我是造口护理智能助手，可以为您解答造口袋更换、皮肤护理、饮食、复查等常见问题。如出现大出血、造口发黑、剧烈腹痛等情况请立即就医。' }])
const question = ref('')
const asking = ref(false)
const tickets = ref([])
const popup = ref(false)
const typeShow = ref(false)
const emergencyFlag = ref(false)
const ticketForm = reactive({ type: '', description: '' })
const types = ['造口护理', '饮食指导', '皮肤问题', '复查安排', '心理支持', '其他']

function stLabel(s) { return { PENDING: '待处理', REPLIED: '已回复', TIMEOUT: '已超时' }[s] || s }
async function loadTickets() {
  try { tickets.value = await get('/api/patient/tickets') } catch (e) {}
}
async function ask() {
  const q = question.value.trim()
  if (!q) return
  msgs.value.push({ role: 'user', text: q })
  question.value = ''
  asking.value = true
  try {
    const d = await post('/api/patient/ai/ask', { question: q })
    msgs.value.push({ role: 'ai', text: d.answer, sources: d.sources || [], needHuman: d.needHuman, emergency: d.emergencyHit, question: q })
  } catch (e) {
    msgs.value.push({ role: 'ai', text: '抱歉，服务暂时不可用：' + e.message })
  } finally {
    asking.value = false
    setTimeout(() => window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' }), 60)
  }
}
function openTicket(m) {
  emergencyFlag.value = !!(m && m.emergency)
  ticketForm.type = emergencyFlag.value ? '造口护理' : ''
  ticketForm.description = m && m.question ? m.question : ''
  popup.value = true
}
function onSelectType(a) { ticketForm.type = a.value; typeShow.value = false }
async function submitTicket() {
  if (!ticketForm.type) return showToast('请选择问题类型')
  if (!ticketForm.description.trim()) return showToast('请填写问题描述')
  try {
    await post('/api/patient/tickets', { type: ticketForm.type, description: ticketForm.description, emergency: emergencyFlag.value })
    popup.value = false
    showSuccessToast('已提交，主管医护会尽快回复')
    tab.value = 'human'
    loadTickets()
  } catch (e) { showToast(e.message) }
}
onMounted(loadTickets)
</script>
<style scoped>
.consult { min-height: calc(100vh - 62px); padding-bottom: 8px; }
.chat { padding: 12px 12px 4px; min-height: 46vh; }
.msg { display: flex; margin-bottom: 10px; }
.msg.user { justify-content: flex-end; }
.bubble { max-width: 82%; border-radius: 12px; padding: 10px 12px; font-size: 14px; line-height: 1.65; background: #fff; white-space: pre-wrap; }
.msg.user .bubble { background: #2f9e79; color: #fff; }
.bubble.emergency { background: #fff1f0; border: 1px solid #ffa39e; color: #cf1322; }
.bubble.warn { background: #fffbe6; border: 1px solid #ffe58f; }
.sources { margin-top: 8px; border-top: 1px dashed #e5e6eb; padding-top: 6px; font-size: 12px; }
.src-title { color: #909399; margin-bottom: 2px; }
.src-row { color: #323233; }
.muted { color: #909399; font-size: 11px; }
.human-btn { margin-top: 8px; text-align: right; }
.input-bar { display: flex; align-items: center; gap: 8px; padding: 8px 12px; background: #fff; position: sticky; bottom: 0; }
.ai-tip { font-size: 11px; color: #909399; padding: 0 14px 10px; line-height: 1.6; }
.ticket { background: #fff; margin: 0 12px 10px; border-radius: 12px; padding: 12px; font-size: 13px; }
.t-head { display: flex; align-items: center; gap: 6px; margin-bottom: 6px; }
.grow { flex: 1; }
.t-desc { color: #323233; line-height: 1.6; }
.t-time { font-size: 11px; color: #909399; margin-top: 4px; }
.reply { margin-top: 8px; background: #f0f9eb; border-radius: 8px; padding: 8px 10px; line-height: 1.6; }
.pending-tip { margin-top: 8px; font-size: 12px; color: #e6a23c; }
.pop-title { text-align: center; font-weight: 600; padding: 16px; }
</style>
