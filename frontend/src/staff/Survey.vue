<template>
  <div class="page">
    <div class="page-title">满意度问卷与评价汇总</div>
    <div class="card">
      <el-tabs v-model="tab" @tab-change="onTab">
        <el-tab-pane label="问卷题目管理" name="questions">
          <div class="muted mb12">支持按阶段开启 / 关闭问卷；题目可新增、删除、上移 / 下移排序并配置选项，保存后管理端回显与患者端取题一致。</div>
          <div v-for="(q, qi) in qs" :key="qi" class="q-card">
            <div class="flex gap8">
              <span class="q-no">{{ qi + 1 }}</span>
              <el-input v-model="q.title" style="flex:1" size="small" />
              <el-select v-model="q.type" size="small" style="width:100px">
                <el-option label="单选题" value="SINGLE" /><el-option label="建议题" value="TEXT" />
              </el-select>
              <el-switch v-model="q.enabled" size="small" />
              <el-button link type="primary" :disabled="qi === 0" @click="moveQ(qi, -1)">上移</el-button>
              <el-button link type="primary" :disabled="qi === qs.length - 1" @click="moveQ(qi, 1)">下移</el-button>
              <el-button link type="danger" @click="qs.splice(qi, 1)">删除题目</el-button>
            </div>
            <div v-if="q.type === 'SINGLE'" class="opts">
              <div v-for="(o, oi) in q.options" :key="oi" class="flex gap8 mt8">
                <el-input v-model="o.label" size="small" placeholder="选项文字" style="width:180px" />
                <el-input-number v-model="o.score" size="small" :min="0" :max="10" controls-position="right" style="width:100px" />
                <el-button link type="danger" @click="q.options.splice(oi, 1)">删除</el-button>
              </div>
              <el-button link type="primary" size="small" class="mt8" @click="q.options.push({ label: '', score: 0 })">+ 添加选项</el-button>
            </div>
          </div>
          <div class="flex gap8">
            <el-button plain size="small" @click="qs.push({ title: '新题目', type: 'SINGLE', enabled: true, options: [{ label: '选项1', score: 5 }, { label: '选项2', score: 3 }] })">+ 新增题目</el-button>
            <el-button plain size="small" @click="qs.push({ title: '其他建议', type: 'TEXT', enabled: true, options: [] })">+ 新增建议题</el-button>
          </div>
          <div class="mt12"><el-button type="primary" @click="saveQuestions">保存问卷题目</el-button></div>
        </el-tab-pane>

        <el-tab-pane label="阶段与推送" name="push">
          <div class="stage-box mb12">
            <div class="flex gap8 wrap" style="align-items:center">
              <b>问卷阶段与开启状态</b>
              <span class="muted">关闭的阶段不参与推送（含随访后自动推送）</span>
              <span class="grow" />
              <el-switch v-model="autoPush" size="small" active-text="随访完成后自动推送对应阶段问卷" @change="saveAutoPush" />
            </div>
            <div class="flex gap8 wrap mt8">
              <div v-for="st in stages" :key="st.code" class="stage-item">
                <el-switch v-model="st.enabled" size="small" />
                <el-tag size="small">{{ st.code }}</el-tag>
                <el-input v-model="st.title" size="small" style="width:150px" />
              </div>
              <el-button size="small" type="primary" plain @click="saveStages">保存阶段配置</el-button>
            </div>
          </div>
          <div class="muted mb12">可按已完成的随访阶段推送对应阶段问卷（如 D30 阶段随访完成后推送 D30 问卷）；未选择阶段时沿用末期 D180 总评推送规则；患者提交后不可修改，未提交前可提醒 1 次。</div>
          <el-table :data="patients" v-loading="loading" size="small">
            <el-table-column prop="patientName" label="患者" width="100" />
            <el-table-column prop="inpatientNo" label="住院号" width="110" />
            <el-table-column label="已完成阶段" min-width="130">
              <template #default="{ row }">
                <el-tag v-for="tp in row.doneTimepoints" :key="tp" size="small" style="margin-right:4px">{{ tp }}</el-tag>
                <span v-if="!row.doneTimepoints || !row.doneTimepoints.length" class="muted">—</span>
              </template>
            </el-table-column>
            <el-table-column label="已推送问卷" min-width="190">
              <template #default="{ row }">
                <div v-for="p in row.pushes" :key="p.id" style="margin:2px 0">
                  <el-tag size="small" :type="p.status === 'SUBMITTED' ? 'success' : 'warning'">{{ p.stage || 'D180总评' }} · {{ p.status === 'SUBMITTED' ? '已提交' : '已推送' }}{{ p.autoPushed ? '（自动）' : '' }}</el-tag>
                  <span v-if="p.status !== 'SUBMITTED' && !p.reminded" class="link" style="margin-left:6px" @click="remind(p)">提醒(1次)</span>
                  <span v-if="p.reminded" class="muted" style="margin-left:4px">已提醒</span>
                </div>
                <span v-if="!row.pushes || !row.pushes.length" class="muted">未推送</span>
              </template>
            </el-table-column>
            <el-table-column label="推送阶段" width="150">
              <template #default="{ row }">
                <el-select v-model="row.stageChoice" size="small" clearable placeholder="选择已完成阶段" style="width:130px">
                  <el-option v-for="st in enabledStages" :key="st.code" :label="st.code + ' ' + st.title" :value="st.code" :disabled="!(row.doneTimepoints || []).includes(st.code)" />
                </el-select>
              </template>
            </el-table-column>
            <el-table-column label="操作" width="140">
              <template #default="{ row }">
                <el-button type="primary" link @click="push(row)">{{ row.stageChoice ? '推送阶段问卷' : '推送问卷' }}</el-button>
              </template>
            </el-table-column>
          </el-table>
        </el-tab-pane>

        <el-tab-pane label="评价汇总" name="summary">
          <div class="flex gap8 mb12">
            <el-date-picker v-model="range" type="daterange" value-format="YYYY-MM-DD" size="small" start-placeholder="开始日期" end-placeholder="结束日期" @change="loadSummary" />
            <el-button size="small" @click="loadSummary">查询</el-button>
            <span class="muted">已回收 {{ sum.submittedCount }} 份</span>
          </div>
          <el-table v-if="sum.stageStats && sum.stageStats.length" :data="sum.stageStats" size="small" style="margin-bottom:12px">
            <el-table-column label="问卷阶段" min-width="180"><template #default="{ row }">{{ row.title }}<span v-if="row.code" class="muted">（{{ row.code }}）</span></template></el-table-column>
            <el-table-column prop="submittedCount" label="已回收" width="90" />
            <el-table-column label="均分" width="100"><template #default="{ row }">{{ row.avgScore ?? '—' }}</template></el-table-column>
          </el-table>
          <el-row :gutter="12">
            <el-col :xs="24" :sm="12" v-for="q in sum.questions" :key="q.questionId">
              <div class="sum-card">
                <div class="flex gap8">
                  <b style="flex:1">{{ q.seq }}. {{ q.title }}</b>
                  <template v-if="q.type === 'SINGLE'"><span class="avg">{{ q.avgScore ?? '—' }}</span><span class="muted">/5 均分</span></template>
                  <span v-else class="muted">{{ q.suggestionCount }} 条建议</span>
                </div>
                <template v-if="q.type === 'SINGLE'">
                  <div v-for="(v, k) in q.distribution" :key="k" class="chart-bar">
                    <span style="width:66px">{{ k }}</span>
                    <div class="track"><div class="fill" :style="{ width: (q.answeredCount ? v * 100 / q.answeredCount : 0) + '%' }" /></div>
                    <span style="width:24px;text-align:right">{{ v }}</span>
                  </div>
                </template>
                <template v-else>
                  <div v-for="(s, i) in sum.suggestions" :key="i" class="suggestion">「{{ s.content }}」<span class="muted">{{ fmtDate(s.submittedAt) }}</span></div>
                  <div v-if="!sum.suggestions.length" class="muted">暂无建议</div>
                </template>
              </div>
            </el-col>
          </el-row>
        </el-tab-pane>
      </el-tabs>
    </div>
  </div>
</template>
<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { get, post, put, fmtDate } from '../api'

const tab = ref('questions')
const qs = ref([])
const patients = ref([])
const loading = ref(false)
const range = ref([])
const stages = ref([])
const autoPush = ref(false)
const sum = reactive({ submittedCount: 0, questions: [], suggestions: [], stageStats: [] })
const enabledStages = computed(() => stages.value.filter(s => s.enabled))

async function loadQuestions() {
  try { qs.value = await get('/api/survey/questions') } catch (e) { ElMessage.error(e.message) }
}
function moveQ(i, dir) {
  const j = i + dir
  if (j < 0 || j >= qs.value.length) return
  const t = qs.value[i]
  qs.value.splice(i, 1, qs.value[j])
  qs.value.splice(j, 1, t)
}
async function saveQuestions() {
  if (!qs.value.length) return ElMessage.warning('问卷至少需要 1 道题目')
  if (!qs.value.some(q => q.type === 'SINGLE')) return ElMessage.warning('问卷至少需要 1 道单选题')
  for (const q of qs.value) {
    if (!q.title || !q.title.trim()) return ElMessage.warning('题目不能为空')
    if (q.type === 'SINGLE' && (!q.options || q.options.length < 2)) return ElMessage.warning(`单选题至少需要 2 个选项：${q.title}`)
  }
  const payload = qs.value.map(q => ({ id: q.id, title: q.title, type: q.type, enabled: q.enabled, options: (q.options || []).map(o => ({ label: o.label, score: o.score })) }))
  try {
    qs.value = await put('/api/survey/questions', payload)
    ElMessage.success('问卷题目已保存')
  } catch (e) { ElMessage.error(e.message) }
}
async function loadStages() {
  try {
    const d = await get('/api/survey/stages')
    stages.value = d.stages || []
    autoPush.value = !!d.autoPush
  } catch (e) { ElMessage.error(e.message) }
}
async function saveStages() {
  try {
    for (const st of stages.value) if (!st.title || !st.title.trim()) return ElMessage.warning('阶段名称不能为空')
    stages.value = await put('/api/survey/stages', { stages: stages.value.map(s => ({ code: s.code, title: s.title, enabled: s.enabled })) })
    ElMessage.success('阶段配置已保存')
  } catch (e) { ElMessage.error(e.message) }
}
async function saveAutoPush() {
  try {
    await post('/api/survey/auto-push', { enabled: autoPush.value })
    ElMessage.success(autoPush.value ? '已开启随访后自动推送' : '已关闭随访后自动推送')
  } catch (e) { ElMessage.error(e.message) }
}
async function loadPatients() {
  loading.value = true
  try {
    const rows = await get('/api/survey/patients')
    rows.forEach(r => { r.stageChoice = r.stageChoice || '' })
    patients.value = rows
  } catch (e) { ElMessage.error(e.message) } finally { loading.value = false }
}
async function loadSummary() {
  const [from, to] = range.value || []
  try { Object.assign(sum, { stageStats: [], questions: [], suggestions: [], submittedCount: 0 }, await get('/api/survey/summary', { from: from || undefined, to: to || undefined })) } catch (e) { ElMessage.error(e.message) }
}
async function push(row) {
  try {
    await post('/api/survey/push', { patientId: row.patientId, stage: row.stageChoice || undefined })
    ElMessage.success(row.stageChoice ? `已推送 ${row.stageChoice} 阶段问卷` : '问卷已推送')
    row.stageChoice = ''
    loadPatients()
  } catch (e) { ElMessage.error(e.message) }
}
async function remind(p) {
  try { await post(`/api/survey/push/${p.id}/remind`); ElMessage.success('已提醒 1 次'); loadPatients() } catch (e) { ElMessage.error(e.message) }
}
function onTab(name) {
  if (name === 'push') { loadStages(); loadPatients() }
  if (name === 'summary') { loadSummary(); if (!qs.value.length) loadQuestions() }
}
onMounted(() => { loadQuestions(); loadStages() })
</script>
<style scoped>
.q-card { background: #fafafa; border-radius: 6px; padding: 12px; margin-bottom: 10px; }
.q-no { width: 22px; height: 22px; line-height: 22px; text-align: center; border-radius: 50%; background: #409eff; color: #fff; font-size: 12px; flex-shrink: 0; }
.opts { margin-left: 30px; }
.mt8 { margin-top: 8px; }
.mt12 { margin-top: 12px; }
.sum-card { background: #fafafa; border-radius: 6px; padding: 12px; margin-bottom: 12px; min-height: 130px; }
.avg { font-size: 20px; font-weight: 700; color: #409eff; }
.suggestion { font-size: 13px; padding: 4px 0; border-bottom: 1px dashed #eee; }
.stage-box { background: #fafafa; border-radius: 6px; padding: 12px; }
.stage-item { display: flex; align-items: center; gap: 6px; background: #fff; border: 1px solid #ebeef5; border-radius: 6px; padding: 6px 8px; }
.link { color: #e6a23c; cursor: pointer; }
</style>
