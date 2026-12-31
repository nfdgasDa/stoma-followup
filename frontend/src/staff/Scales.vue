<template>
  <div class="page">
    <div class="page-title">随访量表 <span class="muted" style="font-weight:400">（量表与题目 · 评分规则与映射）</span></div>
    <div class="card">
      <el-tabs v-model="tab">
        <el-tab-pane label="量表与题目" name="scales">
    <div v-loading="loading">
      <div class="flex gap8 mb12 wrap" style="align-items:center">
        <el-select v-model="filterDisease" placeholder="按病种筛选" clearable size="small" style="width:140px">
          <el-option v-for="d in diseases" :key="d" :label="d" :value="d" />
        </el-select>
        <el-select v-model="filterDept" placeholder="按科室筛选" clearable size="small" style="width:150px">
          <el-option v-for="d in depts" :key="d.id" :label="d.name" :value="d.id" />
        </el-select>
        <span class="muted">量表按随访时点自动匹配；开启状态的量表可在随访计划中选用，关闭后新计划不可选用。</span>
        <span class="grow" />
        <el-button v-if="canManage" type="primary" size="small" @click="openCreate">新增量表</el-button>
      </div>
      <el-collapse v-model="active">
        <el-collapse-item v-for="s in shown" :key="s.scale.id" :name="s.scale.id">
          <template #title>
            <b>{{ s.scale.name }}</b>
            <el-tag size="small" style="margin-left:8px">{{ s.scale.timepoint }}</el-tag>
            <el-tag size="small" type="info" style="margin-left:6px">{{ s.scale.disease || '通用' }}</el-tag>
            <span class="muted" style="margin-left:10px">{{ s.scale.code }} · 满分 {{ s.scale.maxScore }} · {{ s.questions.length }} 题 · {{ s.scale.enabled ? '开启' : '关闭' }}</span>
          </template>
          <div class="muted mb12">{{ s.scale.description }} <span v-if="s.scale.deptId">· 适用科室：{{ deptName(s.scale.deptId) }}</span></div>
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
            <el-button size="small" @click="openEdit(s.scale, s.questions)">编辑量表与题目</el-button>
            <el-button size="small" :type="s.scale.enabled ? 'warning' : 'success'" plain @click="toggle(s.scale)">{{ s.scale.enabled ? '关闭' : '开启' }}</el-button>
            <el-button size="small" type="danger" plain @click="remove(s.scale)">删除</el-button>
          </div>
        </el-collapse-item>
      </el-collapse>
      <el-empty v-if="!loading && shown.length === 0" description="暂无量表" :image-size="70" />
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

    <el-dialog v-model="dlg" :title="form.id ? `编辑量表 · ${form.name}` : '新增量表'" width="780px">
      <el-form label-width="80px" size="small">
        <div class="flex gap8 wrap">
          <el-form-item label="量表名称" required style="flex:1;min-width:220px"><el-input v-model="form.name" /></el-form-item>
          <el-form-item label="量表编码" required style="width:230px"><el-input v-model="form.code" :disabled="!!form.id" placeholder="如 SCALE_D7" /></el-form-item>
        </div>
        <div class="flex gap8 wrap">
          <el-form-item label="随访时点" required style="width:210px">
            <el-select v-model="form.timepoint"><el-option v-for="t in timepoints" :key="t" :label="t" :value="t" /></el-select>
          </el-form-item>
          <el-form-item label="适用病种" style="flex:1;min-width:180px">
            <el-select v-model="form.disease" filterable allow-create default-first-option placeholder="如 肠造口 / 泌尿造口 / 通用">
              <el-option v-for="d in diseaseOptions" :key="d" :label="d" :value="d" />
            </el-select>
          </el-form-item>
          <el-form-item label="适用科室" style="width:210px">
            <el-select v-model="form.deptId" clearable placeholder="全部科室"><el-option v-for="d in depts" :key="d.id" :label="d.name" :value="d.id" /></el-select>
          </el-form-item>
        </div>
        <el-form-item label="说明"><el-input v-model="form.description" /></el-form-item>
        <el-form-item label="开启状态"><el-switch v-model="form.enabled" active-text="开启" inactive-text="关闭" /></el-form-item>
      </el-form>
      <div class="muted mb12">题目可逐条编辑并上移 / 下移排序；options 为数组：[{label, score, warning?}]</div>
      <div v-for="(q, i) in form.questions" :key="i" class="q-edit">
        <div class="flex gap8">
          <span class="q-no">{{ i + 1 }}</span>
          <el-input v-model="q.content" placeholder="题目内容" style="flex:1" />
          <el-select v-model="q.type" style="width:96px"><el-option label="SINGLE" value="SINGLE" /><el-option label="MULTI" value="MULTI" /><el-option label="TEXT" value="TEXT" /></el-select>
          <el-input v-model="q.dimension" placeholder="维度" style="width:100px" />
          <el-button link type="primary" :disabled="i === 0" @click="moveQ(i, -1)">上移</el-button>
          <el-button link type="primary" :disabled="i === form.questions.length - 1" @click="moveQ(i, 1)">下移</el-button>
          <el-button type="danger" link @click="form.questions.splice(i, 1)">删除</el-button>
        </div>
        <el-input v-model="q.options" type="textarea" :rows="2" class="mt8" placeholder='[{"label":"完全了解","score":2},{"label":"部分了解","score":1}]' />
      </div>
      <el-button type="primary" plain size="small" class="mt12" @click="addQuestion">添加题目</el-button>
      <template #footer>
        <el-button @click="dlg = false">取消</el-button>
        <el-button type="primary" @click="saveAll">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>
<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { get, post, put, del } from '../api'

const user = JSON.parse(localStorage.getItem('user_staff') || '{}')
const isHead = user.role === 'HEAD'
const canManage = isHead || (user.permissions || []).includes('scale:manage')
const tab = ref('scales')
const rules = ref(null)
const rulesLoading = ref(false)
const ruleForm = reactive({ passRate: 0.8, warnRate: 0.6 })
const list = ref([])
const depts = ref([])
const active = ref([])
const loading = ref(false)
const dlg = ref(false)
const filterDisease = ref('')
const filterDept = ref(null)
const timepoints = ['D0', 'D7', 'D30', 'D90', 'D180', 'EOC']
const diseaseOptions = ['通用', '肠造口', '泌尿造口', '造口周围皮肤并发症']
const form = reactive({ id: null, code: '', name: '', timepoint: 'D7', disease: '通用', deptId: null, description: '', enabled: true, questions: [] })

const parseOpts = s => { try { return JSON.parse(s || '[]') } catch (e) { return [] } }
const diseases = computed(() => [...new Set(list.value.map(x => x.scale.disease || '通用'))])
const shown = computed(() => list.value.filter(x => (!filterDisease.value || (x.scale.disease || '通用') === filterDisease.value) && (!filterDept.value || x.scale.deptId === filterDept.value)))
const deptName = id => depts.value.find(d => d.id === id)?.name || '—'

async function load() {
  loading.value = true
  try { list.value = await get('/api/scales') } catch (e) { ElMessage.error(e.message) } finally { loading.value = false }
}
async function loadDepts() {
  try { depts.value = await get('/api/admin/departments') } catch (e) {}
}
function addQuestion() { form.questions.push({ content: '', type: 'SINGLE', dimension: '', options: '[{"label":"是","score":2},{"label":"否","score":0}]' }) }
function moveQ(i, dir) {
  const j = i + dir
  if (j < 0 || j >= form.questions.length) return
  const t = form.questions[i]
  form.questions.splice(i, 1, form.questions[j])
  form.questions.splice(j, 1, t)
}
function openCreate() {
  Object.assign(form, { id: null, code: '', name: '', timepoint: 'D7', disease: '通用', deptId: null, description: '', enabled: true, questions: [] })
  dlg.value = true
}
function openEdit(scale, questions) {
  Object.assign(form, {
    id: scale.id, code: scale.code, name: scale.name, timepoint: scale.timepoint, disease: scale.disease || '通用',
    deptId: scale.deptId || null, description: scale.description, enabled: scale.enabled,
    questions: questions.map(q => ({ content: q.content, type: q.type, dimension: q.dimension, options: q.options }))
  })
  dlg.value = true
}
async function saveAll() {
  if (!form.name?.trim()) return ElMessage.warning('量表名称必填')
  if (!form.id && !form.code?.trim()) return ElMessage.warning('量表编码必填')
  for (const q of form.questions) {
    if (!q.content?.trim()) return ElMessage.warning('题目内容不能为空')
    if (q.type !== 'TEXT') { try { JSON.parse(q.options) } catch (e) { return ElMessage.warning(`题目「${q.content}」的选项 JSON 格式错误`) } }
  }
  const base = { name: form.name.trim(), timepoint: form.timepoint, disease: form.disease || '通用', deptId: form.deptId, description: form.description, enabled: form.enabled }
  let id = form.id
  try {
    if (!id) {
      const created = await post('/api/scales', { ...base, code: form.code.trim() })
      id = created.id
    } else {
      await put(`/api/scales/${id}`, base)
    }
    if (form.questions.length > 0) {
      try { await put(`/api/scales/${id}/questions`, form.questions) }
      catch (qe) {
        if (String(qe.message || '').includes('已有随访记录')) {
          ElMessage.warning('基本信息已保存；该量表已有随访记录，题目不可修改')
          dlg.value = false; load(); return
        }
        throw qe
      }
    }
    ElMessage.success('量表已保存')
    dlg.value = false
    load()
  } catch (e) { ElMessage.error(e.message) }
}
async function toggle(scale) {
  try {
    await post(`/api/scales/${scale.id}/toggle`)
    ElMessage.success(scale.enabled ? '已关闭，新随访计划不再选用该量表' : '已开启，可在随访计划中选用')
    load()
  } catch (e) { ElMessage.error(e.message) }
}
async function remove(scale) {
  try {
    await ElMessageBox.confirm(`确定删除量表「${scale.name}」？已被随访计划或记录引用的量表将降级为关闭并保留历史数据。`, '提示', { type: 'warning' })
    const left = await del(`/api/scales/${scale.id}`)
    ElMessage.success(left && left.enabled === false ? '该量表已被引用，已关闭并保留历史数据' : '已删除')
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
onMounted(() => { load(); loadDepts(); loadRules() })
</script>
<style scoped>
.opt-chip { display: inline-block; background: #f4f4f5; border-radius: 10px; padding: 1px 8px; margin: 1px 4px 1px 0; font-size: 12px; }
.opt-chip.warn { background: #fef0f0; color: #f56c6c; }
.q-edit { background: #fafafa; border-radius: 6px; padding: 10px; margin-bottom: 10px; }
.q-no { width: 22px; height: 22px; line-height: 22px; text-align: center; border-radius: 50%; background: #409eff; color: #fff; font-size: 12px; flex-shrink: 0; }
.mt8 { margin-top: 8px; }
</style>
