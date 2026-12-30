<template>
  <div class="page">
    <div class="page-title">AI 知识库与配置</div>
    <div class="card">
      <el-tabs v-model="tab" @tab-change="onTab">
        <el-tab-pane label="AI 配置" name="config">
          <el-alert v-if="cfg.warning" type="warning" :closable="false" :title="cfg.warning" style="margin-bottom:12px" />
          <el-alert v-if="!cfg.warning" type="success" :closable="false" :title="`已发布知识 ${cfg.publishedKnowledgeCount} 篇，满足不少于 10 篇的要求`" style="margin-bottom:12px" />
          <el-form label-width="110px" size="small" style="max-width:720px">
            <el-form-item label="系统提示词">
              <el-input v-model="cfg.promptTemplate" type="textarea" :rows="5" />
            </el-form-item>
            <el-form-item label="急症词表">
              <el-input v-model="cfg.emergencyWords" type="textarea" :rows="2" placeholder="逗号分隔，如：大出血,晕厥,剧烈腹痛" />
            </el-form-item>
            <el-form-item label="Mock 开关">
              <el-switch v-model="cfg.mockEnabled" active-text="开启（不调用大模型，返回预置应答）" inactive-text="关闭" />
            </el-form-item>
            <el-form-item label="模型">
              <el-input v-model="cfg.model" placeholder="qwen-plus" />
            </el-form-item>
            <el-form-item label="API Key">
              <el-input v-model="apiKeyInput" type="password" show-password :placeholder="cfg.apiKeySet ? '已设置，留空则不修改' : '未设置（未设置时走 Mock 应答）'" />
            </el-form-item>
            <el-form-item>
              <el-button type="primary" @click="saveConfig">保存配置</el-button>
              <span class="muted" style="margin-left:10px">保存后立即生效并写入操作日志</span>
            </el-form-item>
          </el-form>
        </el-tab-pane>

        <el-tab-pane label="知识库" name="knowledge">
          <div class="flex gap8 mb12">
            <span class="grow muted">仅“已发布”的知识参与检索，回答会展示来源标题与更新时间</span>
            <el-button type="primary" size="small" @click="openKnow()">新增知识</el-button>
          </div>
          <el-table :data="knows" v-loading="loading" size="small">
            <el-table-column prop="title" label="标题" width="220" />
            <el-table-column prop="content" label="正文" show-overflow-tooltip />
            <el-table-column prop="source" label="来源" width="180" />
            <el-table-column label="状态" width="90">
              <template #default="{ row }"><el-tag size="small" :type="row.status === 'PUBLISHED' ? 'success' : 'info'">{{ row.status === 'PUBLISHED' ? '已发布' : row.status }}</el-tag></template>
            </el-table-column>
            <el-table-column label="更新时间" width="140"><template #default="{ row }">{{ fmtDate(row.updatedAt) }}</template></el-table-column>
            <el-table-column label="操作" width="110">
              <template #default="{ row }">
                <el-button link type="primary" @click="openKnow(row)">编辑</el-button>
                <el-button link type="danger" @click="removeKnow(row)">删除</el-button>
              </template>
            </el-table-column>
          </el-table>
        </el-tab-pane>

        <el-tab-pane label="问答记录" name="qa">
          <div class="flex gap8 mb12">
            <el-date-picker v-model="qaRange" type="daterange" value-format="YYYY-MM-DD" size="small" start-placeholder="开始" end-placeholder="结束" />
            <el-select v-model="qaType" size="small" style="width:140px" @change="loadQa">
              <el-option label="全部类型" value="" /><el-option label="普通问答" value="NORMAL" /><el-option label="命中急症词" value="EMERGENCY" /><el-option label="无依据" value="NO_BASIS" /><el-option label="转人工" value="TRANSFER" />
            </el-select>
            <el-button size="small" @click="loadQa">查询</el-button>
            <span class="muted">记录已脱敏，不含患者身份信息</span>
          </div>
          <el-table :data="qas" size="small">
            <el-table-column label="时间" width="140"><template #default="{ row }">{{ fmtDate(row.createdAt) }}</template></el-table-column>
            <el-table-column prop="question" label="问题" width="200" />
            <el-table-column prop="answer" label="答复" show-overflow-tooltip />
            <el-table-column prop="matchedTitles" label="匹配知识" width="180" />
            <el-table-column label="类型" width="130">
              <template #default="{ row }">
                <el-tag v-if="row.emergencyHit" type="danger" size="small">急症词</el-tag>
                <el-tag v-else-if="row.answered" type="success" size="small">正常</el-tag>
                <el-tag v-else type="info" size="small">无依据</el-tag>
                <el-tag v-if="row.transferred" type="warning" size="small" style="margin-left:4px">转人工</el-tag>
              </template>
            </el-table-column>
          </el-table>
        </el-tab-pane>
      </el-tabs>
    </div>

    <el-dialog v-model="kdlg" :title="kForm.id ? '编辑知识' : '新增知识'" width="620px">
      <el-form label-width="70px" size="small">
        <el-form-item label="标题" required><el-input v-model="kForm.title" /></el-form-item>
        <el-form-item label="正文" required><el-input v-model="kForm.content" type="textarea" :rows="5" /></el-form-item>
        <el-form-item label="来源" required><el-input v-model="kForm.source" placeholder="指南/共识/科室规范名称" /></el-form-item>
        <el-form-item label="状态">
          <el-radio-group v-model="kForm.status"><el-radio label="PUBLISHED">已发布</el-radio><el-radio label="DRAFT">草稿</el-radio><el-radio label="OFFLINE">下架</el-radio></el-radio-group>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="kdlg = false">取消</el-button>
        <el-button type="primary" @click="saveKnow">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>
<script setup>
import { onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { get, post, put, del, fmtDate } from '../api'

const tab = ref('config')
const cfg = reactive({ promptTemplate: '', emergencyWords: '', mockEnabled: true, model: 'qwen-plus', apiKeySet: false, publishedKnowledgeCount: 0, warning: null })
const apiKeyInput = ref('')
const knows = ref([])
const qas = ref([])
const loading = ref(false)
const kdlg = ref(false)
const kForm = reactive({ id: null, title: '', content: '', source: '', status: 'PUBLISHED' })
const qaRange = ref([])
const qaType = ref('')

async function loadConfig() {
  try { Object.assign(cfg, await get('/api/ai/config')) } catch (e) { ElMessage.error(e.message) }
}
async function saveConfig() {
  const body = { promptTemplate: cfg.promptTemplate, emergencyWords: cfg.emergencyWords, mockEnabled: cfg.mockEnabled, model: cfg.model }
  if (apiKeyInput.value) body.apiKey = apiKeyInput.value
  try {
    Object.assign(cfg, await put('/api/ai/config', body))
    apiKeyInput.value = ''
    ElMessage.success('配置已保存并立即生效')
  } catch (e) { ElMessage.error(e.message) }
}
async function loadKnow() {
  loading.value = true
  try { knows.value = await get('/api/ai/knowledge') } catch (e) { ElMessage.error(e.message) } finally { loading.value = false }
}
async function loadQa() {
  const [from, to] = qaRange.value || []
  try { qas.value = await get('/api/ai/qa-records', { from: from || undefined, to: to || undefined, type: qaType.value || undefined }) } catch (e) { ElMessage.error(e.message) }
}
function openKnow(k) {
  Object.assign(kForm, k ? { id: k.id, title: k.title, content: k.content, source: k.source, status: k.status } : { id: null, title: '', content: '', source: '', status: 'PUBLISHED' })
  kdlg.value = true
}
async function saveKnow() {
  if (!kForm.title || !kForm.content || !kForm.source) return ElMessage.warning('标题、正文、来源必填')
  try {
    if (kForm.id) await put(`/api/ai/knowledge/${kForm.id}`, kForm)
    else await post('/api/ai/knowledge', kForm)
    ElMessage.success('已保存')
    kdlg.value = false
    loadKnow()
    loadConfig()
  } catch (e) { ElMessage.error(e.message) }
}
async function removeKnow(k) {
  try {
    await ElMessageBox.confirm(`确定删除知识「${k.title}」？`, '提示', { type: 'warning' })
    await del(`/api/ai/knowledge/${k.id}`)
    ElMessage.success('已删除')
    loadKnow()
    loadConfig()
  } catch (e) { if (e !== 'cancel' && e?.message) ElMessage.error(e.message) }
}
function onTab(name) {
  if (name === 'knowledge') loadKnow()
  if (name === 'qa') loadQa()
}
onMounted(loadConfig)
</script>
