<template>
  <div class="page">
    <div class="page-title">随访量表 <span class="muted" style="font-weight:400">（量表与题目 · 评分规则与映射）</span></div>
    <div class="card">
      <el-tabs v-model="tab">
        <el-tab-pane label="量表与题目" name="scales">
    <div v-loading="loading">
      <div class="muted mb12">量表按随访时点自动匹配：D0 出院前评估、D7 健康教育效果、D30 自我护理能力、D90 心理社会、D180 原发病监测。已有随访记录的量表不可修改题目。</div>
      <el-collapse v-model="active">
        <el-collapse-item v-for="s in list" :key="s.scale.id" :name="s.scale.id">
          <template #title>
            <b>{{ s.scale.name }}</b>
            <el-tag size="small" style="margin-left:8px">{{ s.scale.timepoint }}</el-tag>
            <span class="muted" style="margin-left:10px">{{ s.scale.code }} · 满分 {{ s.scale.maxScore }} · {{ s.questions.length }} 题 · {{ s.scale.enabled ? '启用' : '停用' }}</span>
          </template>
          <div class="muted mb12">{{ s.scale.description }}</div>
          <el-table :data="s.questions" size="small">
            <el-table-column prop="seq" label="#" width="40" />
            <el-table-column prop="content" label="题目" />
            <el-table-column prop="type" label="题型" width="70" />
            <el-table-column prop="dimension" label="维度" width="90" />
            <el-table-column prop="maxScore" label="满分" width="60" />
            <el-table-column label="选项（分值/预警）">
              <template #default="{ row }">
                <span v-for="(o, i) in parseOpts(row.options)" :key="i" class="opt-chip" :class="{ warn: o.warning }">{{ o.label }}·{{ o.score }}</span>
              </template>
            </el-table-column>
          </el-table>
          <div class="mt12" v-if="canManage">
            <el-button size="small" @click="openEdit(s.scale, s.questions)">编辑题目</el-button>
            <el-button size="small" type="danger" plain :disabled="!s.scale.enabled" @click="remove(s.scale)">{{ s.scale.enabled ? '停用量表' : '已停用' }}</el-button>
          </div>
        </el-collapse-item>
      </el-collapse>
    </div>
        </el-tab-pane>
        <el-tab-pane label="评分规则与映射" name="rules">
          <div v-if="rules" v-loading="rulesLoading">
            <div class="flex gap8 mb12" style="align-items:center;flex-wrap:wrap">
              <span>掌握率达标线（良好/一般分界）</span>
              <el-input-number v-model="ruleForm.passRate" :min="0.1" :max="1" :step="0.05" :precision="2" size="small" :disabled="!canManage" />
              <span style="margin-left:12px">预警阈值（低于则生成预警）</span>
              <el-input-number v-model="ruleForm.warnRate" :min="0.1" :max="0.95" :step="0.05" :precision="2" size="small" :disabled="!canManage" />
              <el-button v-if="canManage" type="primary" size="small" @click="saveRules">保存规则</el-button>
              <span class="muted">完成率 / 按时完成率统计口径：完成数 ÷ 应完成数；补录计入完成但不计入按时完成</span>
            </div>
            <el-table :data="rules.mappings" size="small">
              <el-table-column prop="timepoint" label="随访时点" width="90" />
              <el-table-column prop="scaleName" label="默认量表" width="170" />
              <el-table-column prop="code" label="量表编码" width="110" />
              <el-table-column prop="maxScore" label="满分" width="70" />
              <el-table-column prop="questionCount" label="题数" width="70" />
              <el-table-column label="判定区间" min-width="200">
                <template #default="{ row }">
                  <span class="opt-chip">良好 ≥ {{ pct(ruleForm.passRate) }}</span>
                  <span class="opt-chip">一般 {{ pct(ruleForm.warnRate) }}～{{ pct(ruleForm.passRate) }}</span>
                  <span class="opt-chip warn">需强化 &lt; {{ pct(ruleForm.warnRate) }}</span>
                </template>
              </el-table-column>
              <el-table-column label="预警症状清单" min-width="220">
                <template #default="{ row }">
                  <template v-if="row.warningSymptoms && row.warningSymptoms.length">
                    <el-tag v-for="(w, i) in row.warningSymptoms" :key="i" size="small" type="danger" style="margin:2px 4px 2px 0">{{ w }}</el-tag>
                  </template>
                  <span v-else class="muted">—</span>
                </template>
              </el-table-column>
            </el-table>
          </div>
        </el-tab-pane>
      </el-tabs>
    </div>

    <el-dialog v-model="dlg" :title="`编辑题目 · ${form.name}`" width="760px">
      <el-form label-width="70px" size="small">
        <el-form-item label="名称"><el-input v-model="form.name" /></el-form-item>
        <el-form-item label="说明"><el-input v-model="form.description" /></el-form-item>
        <el-form-item label="启用"><el-switch v-model="form.enabled" /></el-form-item>
      </el-form>
      <div class="muted mb12">题目 JSON 可逐条编辑；options 为数组：[{label, score, warning?}]</div>
      <div v-for="(q, i) in form.questions" :key="i" class="q-edit">
        <div class="flex gap8">
          <span class="q-no">{{ i + 1 }}</span>
          <el-input v-model="q.content" placeholder="题目内容" style="flex:1" />
          <el-select v-model="q.type" style="width:96px"><el-option label="SINGLE" value="SINGLE" /><el-option label="MULTI" value="MULTI" /></el-select>
          <el-input v-model="q.dimension" placeholder="维度" style="width:100px" />
          <el-button type="danger" link @click="form.questions.splice(i, 1)">删除</el-button>
        </div>
        <el-input v-model="q.options" type="textarea" :rows="2" class="mt8" placeholder='[{"label":"完全了解","score":2},{"label":"部分了解","score":1}]' />
      </div>
      <el-button type="primary" plain size="small" class="mt12" @click="addQuestion">添加题目</el-button>
      <template #footer>
        <el-button @click="dlg = false">取消</el-button>
        <el-button type="primary" @click="saveQuestions">保存题目</el-button>
      </template>
    </el-dialog>
  </div>
</template>
<script setup>
import { onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { get, put, del } from '../api'

const user = JSON.parse(localStorage.getItem('user_staff') || '{}')
const isHead = user.role === 'HEAD'
const canManage = isHead || (user.permissions || []).includes('scale:manage')
const tab = ref('scales')
const rules = ref(null)
const rulesLoading = ref(false)
const ruleForm = reactive({ passRate: 0.8, warnRate: 0.6 })
const list = ref([])
const active = ref([])
const loading = ref(false)
const dlg = ref(false)
const form = reactive({ id: null, name: '', description: '', enabled: true, questions: [] })

const parseOpts = s => { try { return JSON.parse(s || '[]') } catch (e) { return [] } }

async function load() {
  loading.value = true
  try { list.value = await get('/api/scales') } catch (e) { ElMessage.error(e.message) } finally { loading.value = false }
}
function addQuestion() { form.questions.push({ content: '', type: 'SINGLE', dimension: '', options: '[{"label":"是","score":2},{"label":"否","score":0}]' }) }
function openEdit(scale, questions) {
  Object.assign(form, { id: scale.id, name: scale.name, description: scale.description, enabled: scale.enabled, questions: questions.map(q => ({ content: q.content, type: q.type, dimension: q.dimension, options: q.options })) })
  dlg.value = true
}
async function saveQuestions() {
  for (const q of form.questions) {
    try { JSON.parse(q.options) } catch (e) { return ElMessage.warning(`题目「${q.content}」的选项 JSON 格式错误`) }
  }
  try {
    await put(`/api/scales/${form.id}`, { name: form.name, description: form.description, enabled: form.enabled })
    await put(`/api/scales/${form.id}/questions`, form.questions)
    ElMessage.success('题目已保存')
    dlg.value = false
    load()
  } catch (e) { ElMessage.error(e.message) }
}
async function remove(scale) {
  try {
    await ElMessageBox.confirm(`确定停用量表「${scale.name}」？停用后保留历史随访记录，新随访不再使用该量表。`, '提示', { type: 'warning' })
    await del(`/api/scales/${scale.id}`)
    ElMessage.success('已停用，历史数据保留')
    load()
  } catch (e) { if (e !== 'cancel' && e?.message) ElMessage.error(e.message) }
}
const pct = v => Math.round(Number(v || 0) * 100) + '%'
async function loadRules() {
  rulesLoading.value = true
  try {
    rules.value = await get('/api/admin/rules')
    ruleForm.passRate = Number(rules.value.passRate); ruleForm.warnRate = Number(rules.value.warnRate)
  } catch (e) { ElMessage.error(e.message) } finally { rulesLoading.value = false }
}
async function saveRules() {
  try {
    rules.value = await put('/api/admin/rules', { passRate: ruleForm.passRate, warnRate: ruleForm.warnRate })
    ElMessage.success('评分规则已保存，新提交的随访按新阈值判定')
  } catch (e) { ElMessage.error(e.message) }
}
onMounted(() => { load(); loadRules() })
</script>
<style scoped>
.opt-chip { display: inline-block; background: #f4f4f5; border-radius: 10px; padding: 1px 8px; margin: 1px 4px 1px 0; font-size: 12px; }
.opt-chip.warn { background: #fef0f0; color: #f56c6c; }
.q-edit { background: #fafafa; border-radius: 6px; padding: 10px; margin-bottom: 10px; }
.q-no { width: 22px; height: 22px; line-height: 22px; text-align: center; border-radius: 50%; background: #409eff; color: #fff; font-size: 12px; flex-shrink: 0; }
.mt8 { margin-top: 8px; }
</style>
