<template>
  <div class="page">
    <div class="page-title">满意度问卷与评价汇总</div>
    <div class="card">
      <el-tabs v-model="tab" @tab-change="onTab">
        <el-tab-pane label="问卷题目管理" name="questions">
          <div class="muted mb12">满意度问卷为 5 道单选题 + 1 条建议，与随访量表分开管理；保存后管理端回显与患者端取题一致。</div>
          <div v-for="(q, qi) in qs" :key="qi" class="q-card">
            <div class="flex gap8">
              <span class="q-no">{{ qi + 1 }}</span>
              <el-input v-model="q.title" style="flex:1" size="small" />
              <el-tag size="small" :type="q.type === 'SINGLE' ? '' : 'info'">{{ q.type === 'SINGLE' ? '单选题' : '建议题' }}</el-tag>
              <el-switch v-model="q.enabled" size="small" />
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
          <el-button type="primary" @click="saveQuestions">保存问卷题目</el-button>
        </el-tab-pane>

        <el-tab-pane label="推送与回收" name="push">
          <div class="muted mb12">仅在第 6 个月（D180）随访完成后允许推送；患者提交后不可修改；未提交前可提醒 1 次。</div>
          <el-table :data="patients" v-loading="loading" size="small">
            <el-table-column prop="patientName" label="患者" width="100" />
            <el-table-column prop="inpatientNo" label="住院号" width="120" />
            <el-table-column label="D180 随访" width="100">
              <template #default="{ row }"><el-tag size="small" :type="row.d180Done ? 'success' : 'info'">{{ row.d180Done ? '已完成' : '未完成' }}</el-tag></template>
            </el-table-column>
            <el-table-column label="问卷状态" width="110">
              <template #default="{ row }">
                <el-tag v-if="row.push" size="small" :type="row.push.status === 'SUBMITTED' ? 'success' : 'warning'">{{ row.push.status === 'SUBMITTED' ? '已提交' : '已推送' }}</el-tag>
                <span v-else class="muted">未推送</span>
              </template>
            </el-table-column>
            <el-table-column label="推送时间" width="140"><template #default="{ row }">{{ fmtDate(row.push?.pushedAt) }}</template></el-table-column>
            <el-table-column label="提交时间" width="140"><template #default="{ row }">{{ fmtDate(row.push?.submittedAt) }}</template></el-table-column>
            <el-table-column label="提醒" width="160">
              <template #default="{ row }">
                <span v-if="row.push?.reminded" class="muted">已提醒 {{ fmtDate(row.push.remindedAt).slice(5, 16) }}</span>
                <span v-else class="muted">-</span>
              </template>
            </el-table-column>
            <el-table-column label="操作" width="180">
              <template #default="{ row }">
                <el-button v-if="!row.push" type="primary" link @click="push(row)">推送问卷</el-button>
                <el-button v-if="row.push && row.push.status !== 'SUBMITTED' && !row.push.reminded" type="warning" link @click="remind(row)">提醒(1次)</el-button>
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
          <el-row :gutter="12">
            <el-col :span="12" v-for="q in sum.questions" :key="q.questionId">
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
import { onMounted, reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { get, post, put, fmtDate } from '../api'

const tab = ref('questions')
const qs = ref([])
const patients = ref([])
const loading = ref(false)
const range = ref([])
const sum = reactive({ submittedCount: 0, questions: [], suggestions: [] })

async function loadQuestions() {
  try { qs.value = await get('/api/survey/questions') } catch (e) { ElMessage.error(e.message) }
}
async function saveQuestions() {
  const payload = qs.value.map(q => ({ title: q.title, type: q.type, enabled: q.enabled, options: (q.options || []).map(o => ({ label: o.label, score: o.score })) }))
  try {
    qs.value = await put('/api/survey/questions', payload)
    ElMessage.success('问卷题目已保存')
  } catch (e) { ElMessage.error(e.message) }
}
async function loadPatients() {
  loading.value = true
  try { patients.value = await get('/api/survey/patients') } catch (e) { ElMessage.error(e.message) } finally { loading.value = false }
}
async function loadSummary() {
  const [from, to] = range.value || []
  try { Object.assign(sum, await get('/api/survey/summary', { from: from || undefined, to: to || undefined })) } catch (e) { ElMessage.error(e.message) }
}
async function push(row) {
  try { await post('/api/survey/push', { patientId: row.patientId }); ElMessage.success('问卷已推送'); loadPatients() } catch (e) { ElMessage.error(e.message) }
}
async function remind(row) {
  try { await post(`/api/survey/push/${row.push.id}/remind`); ElMessage.success('已提醒 1 次'); loadPatients() } catch (e) { ElMessage.error(e.message) }
}
function onTab(name) {
  if (name === 'push') loadPatients()
  if (name === 'summary') { loadSummary(); if (!qs.value.length) loadQuestions() }
}
onMounted(loadQuestions)
</script>
<style scoped>
.q-card { background: #fafafa; border-radius: 6px; padding: 12px; margin-bottom: 10px; }
.q-no { width: 22px; height: 22px; line-height: 22px; text-align: center; border-radius: 50%; background: #409eff; color: #fff; font-size: 12px; flex-shrink: 0; }
.opts { margin-left: 30px; }
.mt8 { margin-top: 8px; }
.sum-card { background: #fafafa; border-radius: 6px; padding: 12px; margin-bottom: 12px; min-height: 130px; }
.avg { font-size: 20px; font-weight: 700; color: #409eff; }
.suggestion { font-size: 13px; padding: 4px 0; border-bottom: 1px dashed #eee; }
</style>
