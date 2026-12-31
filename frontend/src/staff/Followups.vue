<template>
  <div class="page">
    <div class="page-title">随访管理 <span class="muted" style="font-weight:400">（随访执行 · 随访计划 · 随访记录）</span></div>
    <div class="card">
      <el-tabs v-model="tab" @tab-change="onTab">
        <el-tab-pane label="随访执行" name="exec">
      <div class="flex gap8 mb12 wrap">
        <el-radio-group v-model="group" size="small" @change="load">
          <el-radio-button label="">全部</el-radio-button>
          <el-radio-button label="TODAY">今日 ({{ counts.TODAY }})</el-radio-button>
          <el-radio-button label="TOMORROW">明日 ({{ counts.TOMORROW }})</el-radio-button>
          <el-radio-button label="OVERDUE">逾期 ({{ counts.OVERDUE }})</el-radio-button>
          <el-radio-button label="RISK">失访风险 ({{ counts.RISK }})</el-radio-button>
          <el-radio-button label="DONE">已完成 ({{ counts.DONE }})</el-radio-button>
        </el-radio-group>
        <el-input v-model="keyword" placeholder="患者姓名 / 住院号" clearable size="small" style="width:200px" @keyup.enter="load" />
        <el-button size="small" @click="load">查询</el-button>
      </div>
      <el-table :data="list" v-loading="loading" size="small">
        <el-table-column label="患者" width="130">
          <template #default="{ row }">
            <span v-if="row.unread" class="dot" />
            {{ row.patientName }}
          </template>
        </el-table-column>
        <el-table-column prop="inpatientNo" label="住院号" width="120" />
        <el-table-column prop="timepoint" label="时点" width="70" />
        <el-table-column prop="planDate" label="计划日" width="110" />
        <el-table-column prop="mode" label="随访方式" width="90" />
        <el-table-column label="分组" width="90">
          <template #default="{ row }"><el-tag size="small" :type="tagType(row.group)">{{ groupLabel(row.group) }}</el-tag></template>
        </el-table-column>
        <el-table-column label="催办" width="80"><template #default="{ row }">{{ row.reminded ? '已催办' : '-' }}</template></el-table-column>
        <el-table-column label="操作" min-width="200">
          <template #default="{ row }">
            <el-button type="primary" link @click="open(row)">{{ row.group === 'DONE' ? '查看' : '随访' }}</el-button>
            <el-button v-if="row.group !== 'DONE' && row.mode === 'ONLINE' && !row.reminded" type="warning" link @click="remind(row)">催办</el-button>
            <el-button v-if="row.group !== 'DONE'" link @click="openAdjust(row)">调整计划</el-button>
          </template>
        </el-table-column>
      </el-table>
      <el-empty v-if="!loading && list.length === 0" description="暂无随访计划" :image-size="70" />
        </el-tab-pane>

        <el-tab-pane label="随访计划" name="plan">
          <div class="flex gap8 mb12 wrap" style="align-items:center">
            <span class="muted">维护随访计划的任务名称、任务类型、随访量表、随访医护人员群组与随访策略；新增患者生成随访计划时按已启用的计划模板生成。</span>
            <span class="grow" />
            <el-button v-if="canManage" type="primary" size="small" @click="openTpl()">新增随访计划</el-button>
          </div>
          <el-table :data="templates" v-loading="tplLoading" size="small">
            <el-table-column prop="name" label="任务名称" min-width="140"><template #default="{ row }">{{ row.template.name }}</template></el-table-column>
            <el-table-column label="任务类型" width="110"><template #default="{ row }">{{ taskTypeLabel(row.template.taskType) }}</template></el-table-column>
            <el-table-column prop="timepoint" label="时点" width="70"><template #default="{ row }">{{ row.template.timepoint }}</template></el-table-column>
            <el-table-column label="随访量表" width="160"><template #default="{ row }">{{ row.scaleName || '—' }}</template></el-table-column>
            <el-table-column prop="staffGroup" label="医护群组" width="120"><template #default="{ row }">{{ row.template.staffGroup }}</template></el-table-column>
            <el-table-column label="随访方式" width="90"><template #default="{ row }">{{ modeLabel(row.template.mode) }}</template></el-table-column>
            <el-table-column label="随访策略" min-width="220"><template #default="{ row }">{{ row.template.strategy || ('出院后第 ' + row.template.offsetDays + ' 天') }}</template></el-table-column>
            <el-table-column label="状态" width="80">
              <template #default="{ row }"><el-tag size="small" :type="row.template.enabled ? 'success' : 'info'">{{ row.template.enabled ? '启用' : '停用' }}</el-tag></template>
            </el-table-column>
            <el-table-column v-if="canManage" label="操作" width="140">
              <template #default="{ row }">
                <el-button link type="primary" @click="openTpl(row.template)">编辑</el-button>
                <el-button link type="danger" @click="removeTpl(row.template)">删除</el-button>
              </template>
            </el-table-column>
          </el-table>
        </el-tab-pane>

        <el-tab-pane label="随访记录" name="records">
          <div class="flex gap8 mb12 wrap" style="align-items:center">
            <el-input v-model="recFilter.keyword" placeholder="患者姓名" clearable size="small" style="width:140px" @keyup.enter="loadRecords" />
            <el-select v-model="recFilter.doctorId" placeholder="执行医护" clearable filterable size="small" style="width:150px">
              <el-option v-for="u in staffOptions" :key="u.id" :label="u.realName || u.username" :value="u.id" />
            </el-select>
            <el-date-picker v-model="recRange" type="daterange" value-format="YYYY-MM-DD" size="small" start-placeholder="开始日期" end-placeholder="结束日期" />
            <el-button size="small" type="primary" @click="loadRecords">查询</el-button>
            <span class="muted">共 {{ records.length }} 条</span>
          </div>
          <el-table :data="records" v-loading="recLoading" size="small">
            <el-table-column prop="patientName" label="患者" width="90" />
            <el-table-column prop="timepoint" label="时点" width="70" />
            <el-table-column label="随访方式" width="90"><template #default="{ row }">{{ modeLabel(row.mode) }}</template></el-table-column>
            <el-table-column prop="actualDate" label="随访时间" width="110" />
            <el-table-column label="随访结果" width="150">
              <template #default="{ row }">
                {{ row.totalScore }} / {{ row.maxScore }}（{{ Math.round((row.masteryRate || 0) * 100) }}%）
                <el-tag size="small" :type="row.level === '良好' ? 'success' : row.level === '一般' ? 'warning' : 'danger'">{{ row.level }}</el-tag>
              </template>
            </el-table-column>
            <el-table-column prop="doctorName" label="执行人" width="90" />
            <el-table-column label="补录" width="70"><template #default="{ row }">{{ row.makeup ? '是' : '否' }}</template></el-table-column>
            <el-table-column label="操作" width="70"><template #default="{ row }"><el-button link type="primary" @click="openRecord(row)">详情</el-button></template></el-table-column>
          </el-table>
          <el-empty v-if="!recLoading && records.length === 0" description="暂无随访记录" :image-size="70" />
        </el-tab-pane>
      </el-tabs>
    </div>

    <el-dialog v-model="dlg" :title="`随访 · ${cur.patient?.name || ''} · ${cur.plan?.timepoint || ''}`" width="720px">
      <template v-if="cur.plan">
        <div class="info-line">
          <el-tag size="small">{{ cur.plan.timepoint }}</el-tag>
          <span>计划日 {{ cur.plan.planDate }}</span>
          <span>方式：{{ cur.plan.mode }}</span>
          <span>状态：{{ groupLabel(cur.plan.status) }}</span>
          <span class="muted">查看时间：{{ fmtDate(cur.plan.readAt) }}</span>
        </div>

        <template v-if="cur.record">
          <el-alert type="success" :closable="false" title="该计划已完成随访" style="margin-bottom:12px" />
          <el-descriptions :column="3" border size="small" style="margin-bottom:12px">
            <el-descriptions-item label="得分">{{ cur.record.totalScore }} / {{ cur.record.maxScore }}</el-descriptions-item>
            <el-descriptions-item label="掌握率">{{ Math.round(cur.record.masteryRate * 100) }}%</el-descriptions-item>
            <el-descriptions-item label="等级">{{ cur.record.level }}</el-descriptions-item>
            <el-descriptions-item label="填报人">{{ cur.record.filledBy === 'PATIENT' ? '患者自填' : '医护代填' }}</el-descriptions-item>
            <el-descriptions-item label="补录">{{ cur.record.makeup ? '是（' + cur.record.lateReason + '）' : '否' }}</el-descriptions-item>
            <el-descriptions-item label="主诉">{{ cur.record.chiefComplaint || '-' }}</el-descriptions-item>
          </el-descriptions>
          <el-table :data="parsedAnswers" size="small">
            <el-table-column prop="question" label="题目" />
            <el-table-column prop="score" label="得分" width="70" />
            <el-table-column label="预警" width="80"><template #default="{ row }"><el-tag v-if="row.warning" type="danger" size="small">命中</el-tag><span v-else>-</span></template></el-table-column>
          </el-table>
        </template>

        <template v-else>
          <div class="muted mb12">{{ cur.scale?.name }}（满分 {{ cur.scale?.maxScore }} 分）</div>
          <div v-for="(q, qi) in cur.questions" :key="q.id" class="q-item">
            <div class="q-title"><span class="q-index">{{ qi + 1 }}</span>{{ q.content }} <span class="muted">（{{ q.dimension }}）</span></div>
            <el-radio-group v-if="q.type === 'SINGLE'" v-model="ansOne[q.id]" @change="onPick(q)">
              <el-radio v-for="(o, oi) in parseOpts(q.options)" :key="oi" :label="oi">{{ o.label }}（{{ o.score }}分）</el-radio>
            </el-radio-group>
            <el-checkbox-group v-else v-model="ansMulti[q.id]" @change="onPick(q)">
              <el-checkbox v-for="(o, oi) in parseOpts(q.options)" :key="oi" :label="oi">{{ o.label }}（{{ o.score }}分）</el-checkbox>
            </el-checkbox-group>
          </div>
          <el-form size="small" label-width="90px" class="mt12">
            <el-form-item label="主诉/症状"><el-input v-model="form.chiefComplaint" type="textarea" :rows="2" /></el-form-item>
            <el-form-item label="处理建议"><el-input v-model="form.advice" type="textarea" :rows="2" /></el-form-item>
            <el-form-item v-if="isLate" label="未按时原因" required><el-input v-model="form.lateReason" placeholder="超过计划日，补录须填写原因" /></el-form-item>
          </el-form>
          <div class="muted">当前得分预览：{{ preview.total }} / {{ preview.max }}（{{ preview.rate }}%）</div>
        </template>
      </template>
      <template #footer>
        <el-button @click="dlg = false">关闭</el-button>
        <el-button v-if="cur.plan && !cur.record" type="primary" @click="submit">提交随访</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="adjDlg" title="调整随访计划" width="420px">
      <el-form label-width="90px" size="small">
        <el-form-item label="新计划日"><el-date-picker v-model="adj.planDate" type="date" value-format="YYYY-MM-DD" style="width:100%" /></el-form-item>
        <el-form-item label="随访方式">
          <el-select v-model="adj.mode" style="width:100%">
            <el-option label="电话随访" value="PHONE" /><el-option label="网络随访" value="ONLINE" /><el-option label="门诊随访" value="CLINIC" />
          </el-select>
        </el-form-item>
        <el-form-item label="调整原因" required><el-input v-model="adj.reason" type="textarea" :rows="2" /></el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="adjDlg = false">取消</el-button>
        <el-button type="primary" @click="saveAdjust">保存</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="tplDlg" :title="tplForm.id ? '编辑随访计划' : '新增随访计划'" width="560px">
      <el-form label-width="100px" size="small">
        <el-form-item label="任务名称" required><el-input v-model="tplForm.name" placeholder="如 出院后 1 周健康教育效果评价" /></el-form-item>
        <el-form-item label="任务类型" required>
          <el-select v-model="tplForm.taskType" style="width:100%">
            <el-option label="随访评估" value="FOLLOWUP" /><el-option label="健康教育" value="EDU" /><el-option label="复查提醒" value="REVIEW" />
          </el-select>
        </el-form-item>
        <el-form-item label="随访时点" required>
          <el-select v-model="tplForm.timepoint" style="width:100%">
            <el-option v-for="t in ['D0', 'D7', 'D30', 'D90', 'D180']" :key="t" :label="t" :value="t" />
          </el-select>
        </el-form-item>
        <el-form-item label="随访量表">
          <el-select v-model="tplForm.scaleId" clearable style="width:100%">
            <el-option v-for="sc in scaleOptions" :key="sc.scale.id" :label="`${sc.scale.name}（${sc.scale.timepoint}）`" :value="sc.scale.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="医护群组" required>
          <el-select v-model="tplForm.staffGroup" style="width:100%" filterable allow-create default-first-option>
            <el-option label="主管医护" value="主管医护" /><el-option label="科室医护组" value="科室医护组" /><el-option label="造口专科护士" value="造口专科护士" />
          </el-select>
        </el-form-item>
        <el-form-item label="随访方式" required>
          <el-select v-model="tplForm.mode" style="width:100%">
            <el-option label="电话随访" value="PHONE" /><el-option label="网络随访" value="ONLINE" /><el-option label="门诊随访" value="CLINIC" />
          </el-select>
        </el-form-item>
        <el-form-item label="出院后第 N 天" required><el-input-number v-model="tplForm.offsetDays" :min="0" :max="365" /></el-form-item>
        <el-form-item label="随访策略"><el-input v-model="tplForm.strategy" type="textarea" :rows="2" placeholder="如 逾期 3 天提醒；逾期 7 天升级失访风险" /></el-form-item>
        <el-form-item label="启用"><el-switch v-model="tplForm.enabled" /></el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="tplDlg = false">取消</el-button>
        <el-button type="primary" @click="saveTpl">保存</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="recDlg" :title="`随访记录详情 · ${recCur.patientName || ''} · ${recCur.timepoint || ''}`" width="680px">
      <template v-if="recCur.id">
        <el-descriptions :column="3" border size="small" style="margin-bottom:12px">
          <el-descriptions-item label="随访时间">{{ recCur.actualDate || fmtDate(recCur.createdAt) }}</el-descriptions-item>
          <el-descriptions-item label="随访方式">{{ modeLabel(recCur.mode) }}</el-descriptions-item>
          <el-descriptions-item label="执行人">{{ recCur.doctorName }}</el-descriptions-item>
          <el-descriptions-item label="随访量表">{{ recCur.scaleName || '—' }}</el-descriptions-item>
          <el-descriptions-item label="随访结果">{{ recCur.totalScore }} / {{ recCur.maxScore }}（{{ Math.round((recCur.masteryRate || 0) * 100) }}%）{{ recCur.level }}</el-descriptions-item>
          <el-descriptions-item label="填报人">{{ recCur.filledBy === 'PATIENT' ? '患者自填' : '医护代填' }}</el-descriptions-item>
          <el-descriptions-item label="主诉/症状" :span="3">{{ recCur.chiefComplaint || '—' }}</el-descriptions-item>
          <el-descriptions-item label="处理建议" :span="3">{{ recCur.advice || '—' }}</el-descriptions-item>
          <el-descriptions-item v-if="recCur.makeup" label="补录原因" :span="3">{{ recCur.lateReason }}</el-descriptions-item>
        </el-descriptions>
        <el-table :data="recAnswers" size="small">
          <el-table-column type="index" label="#" width="45" />
          <el-table-column prop="question" label="题目" />
          <el-table-column prop="dimension" label="维度" width="90" />
          <el-table-column prop="score" label="得分" width="70" />
          <el-table-column label="预警" width="70"><template #default="{ row }"><el-tag v-if="row.warning" type="danger" size="small">命中</el-tag><span v-else>-</span></template></el-table-column>
        </el-table>
      </template>
      <template #footer><el-button @click="recDlg = false">关闭</el-button></template>
    </el-dialog>
  </div>
</template>
<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { useRoute } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { get, post, put, del, fmtDate } from '../api'

const route = useRoute()
const user = JSON.parse(localStorage.getItem('user_staff') || '{}')
const canManage = user.role === 'HEAD' || (user.permissions || []).includes('followup:execute')
const tab = ref(route.query.tab === 'plan' || route.query.tab === 'records' ? route.query.tab : 'exec')

// 随访计划模板
const templates = ref([])
const tplLoading = ref(false)
const tplDlg = ref(false)
const scaleOptions = ref([])
const tplForm = reactive({ id: null, name: '', taskType: 'FOLLOWUP', timepoint: 'D7', scaleId: null, staffGroup: '主管医护', mode: 'PHONE', offsetDays: 7, strategy: '', enabled: true })
const taskTypeLabel = t => ({ FOLLOWUP: '随访评估', EDU: '健康教育', REVIEW: '复查提醒' }[t] || t)
const modeLabel = m => ({ PHONE: '电话随访', ONLINE: '网络随访', CLINIC: '门诊随访' }[m] || m)

// 随访记录
const records = ref([])
const recLoading = ref(false)
const recFilter = reactive({ keyword: '', doctorId: null })
const recRange = ref([])
const staffOptions = ref([])
const recDlg = ref(false)
const recCur = reactive({})
const recAnswers = computed(() => { try { return JSON.parse(recCur.answers || '[]') } catch (e) { return [] } })

async function loadTemplates() {
  tplLoading.value = true
  try {
    templates.value = await get('/api/plan-templates')
    if (!scaleOptions.value.length) scaleOptions.value = await get('/api/scales')
  } catch (e) { ElMessage.error(e.message) } finally { tplLoading.value = false }
}
function openTpl(t) {
  Object.assign(tplForm, t ? { id: t.id, name: t.name, taskType: t.taskType, timepoint: t.timepoint, scaleId: t.scaleId, staffGroup: t.staffGroup, mode: t.mode, offsetDays: t.offsetDays, strategy: t.strategy || '', enabled: t.enabled }
    : { id: null, name: '', taskType: 'FOLLOWUP', timepoint: 'D7', scaleId: null, staffGroup: '主管医护', mode: 'PHONE', offsetDays: 7, strategy: '', enabled: true })
  tplDlg.value = true
}
async function saveTpl() {
  if (!tplForm.name.trim()) return ElMessage.warning('任务名称必填')
  try {
    if (tplForm.id) await put(`/api/plan-templates/${tplForm.id}`, tplForm)
    else await post('/api/plan-templates', tplForm)
    ElMessage.success('随访计划已保存')
    tplDlg.value = false
    loadTemplates()
  } catch (e) { ElMessage.error(e.message) }
}
async function removeTpl(t) {
  try {
    await ElMessageBox.confirm(`确定删除随访计划「${t.name}」？`, '提示', { type: 'warning' })
    await del(`/api/plan-templates/${t.id}`)
    ElMessage.success('已删除')
    loadTemplates()
  } catch (e) { if (e !== 'cancel' && e?.message) ElMessage.error(e.message) }
}
async function loadRecords() {
  recLoading.value = true
  const [from, to] = recRange.value || []
  try {
    records.value = await get('/api/followup-records', {
      keyword: recFilter.keyword || undefined, doctorId: recFilter.doctorId || undefined,
      from: from || undefined, to: to || undefined
    })
    if (!staffOptions.value.length) {
      try { staffOptions.value = (await get('/api/admin/staff')).filter(u => u.role !== 'PATIENT') } catch (e) {}
    }
  } catch (e) { ElMessage.error(e.message) } finally { recLoading.value = false }
}
function openRecord(r) {
  Object.keys(recCur).forEach(k => delete recCur[k])
  Object.assign(recCur, r)
  recDlg.value = true
}
function onTab(name) {
  if (name === 'plan') loadTemplates()
  if (name === 'records') loadRecords()
}

const group = ref(route.query.group || '')
const keyword = ref('')
const list = ref([])
const loading = ref(false)
const counts = reactive({ TODAY: 0, TOMORROW: 0, OVERDUE: 0, RISK: 0, DONE: 0 })
const dlg = ref(false)
const cur = reactive({})
const ansOne = reactive({})
const ansMulti = reactive({})
const form = reactive({ chiefComplaint: '', advice: '', lateReason: '' })
const adjDlg = ref(false)
const adj = reactive({ planId: null, planDate: '', mode: 'PHONE', reason: '' })

function groupLabel(g) { return { TODAY: '今日到期', TOMORROW: '明日到期', OVERDUE: '逾期未访', RISK: '失访风险', UPCOMING: '未到期', DONE: '已完成' }[g] || g }
function tagType(g) { return { TODAY: 'primary', TOMORROW: '', OVERDUE: 'warning', RISK: 'danger', DONE: 'success' }[g] || 'info' }
function parseOpts(s) { try { return JSON.parse(s || '[]') } catch (e) { return [] } }
const isLate = computed(() => cur.plan && cur.plan.planDate < new Date().toISOString().slice(0, 10))
const parsedAnswers = computed(() => { try { return JSON.parse(cur.record?.answers || '[]') } catch (e) { return [] } })

const preview = computed(() => {
  if (!cur.questions) return { total: 0, max: 0, rate: 0 }
  let total = 0, max = 0
  cur.questions.forEach(q => {
    max += q.maxScore || 0
    const opts = parseOpts(q.options)
    if (q.type === 'SINGLE') { const i = ansOne[q.id]; if (i !== undefined && opts[i]) total += opts[i].score || 0 }
    else { (ansMulti[q.id] || []).forEach(i => { if (opts[i]) total += opts[i].score || 0 }) }
  })
  return { total, max, rate: max ? Math.round(total * 100 / max) : 0 }
})
function onPick(q) {
  if (q.type === 'SINGLE') (ansMulti[q.id] = [])
  else delete ansOne[q.id]
}

async function load() {
  loading.value = true
  try {
    list.value = await get('/api/followups/todo', { group: group.value || undefined, keyword: keyword.value || undefined })
    const s = await get('/api/dashboard/summary')
    Object.assign(counts, { TODAY: s.TODAY, TOMORROW: s.TOMORROW, OVERDUE: s.OVERDUE, RISK: s.RISK, DONE: s.DONE })
  } catch (e) { ElMessage.error(e.message) } finally { loading.value = false }
}
async function open(row) {
  Object.keys(cur).forEach(k => delete cur[k])
  const d = await get(`/api/followups/${row.planId}`)
  Object.assign(cur, d)
  ;(d.questions || []).forEach(q => {
    if (q.type === 'SINGLE') { const o = parseOpts(q.options); ansOne[q.id] = undefined; delete ansOne[q.id] }
    else ansMulti[q.id] = []
  })
  Object.assign(form, { chiefComplaint: '', advice: '', lateReason: '' })
  dlg.value = true
  load()
}
function buildAnswers() {
  return (cur.questions || []).map(q => {
    const opts = parseOpts(q.options)
    if (q.type === 'SINGLE') {
      const i = ansOne[q.id]
      if (i === undefined) return null
      const o = opts[i]
      return { questionId: q.id, score: o.score || 0, warning: !!o.warning, optionIndex: i }
    }
    const sel = ansMulti[q.id] || []
    if (!sel.length) return null
    let sc = 0, warn = false
    sel.forEach(i => { sc += opts[i].score || 0; if (opts[i].warning) warn = true })
    return { questionId: q.id, score: sc, warning: warn, optionIndex: sel[0] }
  }).filter(Boolean)
}
async function submit() {
  const answers = buildAnswers()
  const need = (cur.questions || []).length
  if (answers.length < need) return ElMessage.warning('请完成全部题目')
  if (isLate.value && !form.lateReason) return ElMessage.warning('已超过计划日，补录须填写未按时原因')
  try {
    const r = await post(`/api/followups/${cur.plan.id}/record`, { answers, ...form })
    ElMessage.success(`随访已提交，得分 ${r.totalScore}/${r.maxScore}（${r.level}）`)
    dlg.value = false
    load()
  } catch (e) { ElMessage.error(e.message) }
}
async function remind(row) {
  try { await post(`/api/followups/${row.planId}/remind`); ElMessage.success('已催办（仅可催办 1 次）'); load() } catch (e) { ElMessage.error(e.message) }
}
function openAdjust(row) {
  Object.assign(adj, { planId: row.planId, planDate: row.planDate, mode: row.mode, reason: '' })
  adjDlg.value = true
}
async function saveAdjust() {
  if (!adj.reason) return ElMessage.warning('请填写调整原因')
  try {
    await put(`/api/followups/${adj.planId}/adjust`, { planDate: adj.planDate, mode: adj.mode, reason: adj.reason })
    ElMessage.success('计划已调整')
    adjDlg.value = false
    load()
  } catch (e) { ElMessage.error(e.message) }
}
onMounted(() => { load(); if (tab.value === 'plan') loadTemplates(); if (tab.value === 'records') loadRecords() })
</script>
<style scoped>
.wrap { flex-wrap: wrap; }
.dot { display: inline-block; width: 8px; height: 8px; border-radius: 50%; background: #f56c6c; margin-right: 4px; vertical-align: middle; }
.info-line { display: flex; align-items: center; gap: 14px; margin-bottom: 12px; font-size: 13px; }
.q-item { padding: 10px 0; border-bottom: 1px dashed #ebeef5; }
.q-title { font-weight: 500; margin-bottom: 6px; }
.q-index { display: inline-block; width: 18px; height: 18px; line-height: 18px; text-align: center; border-radius: 50%; background: #409eff; color: #fff; font-size: 12px; margin-right: 6px; }
</style>
