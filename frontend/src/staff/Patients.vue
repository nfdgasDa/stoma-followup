<template>
  <div class="page">
    <div class="page-title">患者档案 <span class="muted" style="font-weight:400">（基本信息 + 家属信息）</span></div>
    <div class="card">
      <div class="flex gap8 mb12">
        <el-input v-model="keyword" placeholder="姓名 / 手机号 / 住院号" clearable style="width:240px" @keyup.enter="load" />
        <el-button type="primary" @click="load">查询</el-button>
        <span class="grow" />
        <el-button type="primary" plain @click="createVisible = true">新建患者档案</el-button>
      </div>
      <el-table :data="list" v-loading="loading" size="small">
        <el-table-column prop="name" label="姓名" width="90" />
        <el-table-column label="性别" width="60"><template #default="{ row }">{{ row.gender === 'M' ? '男' : row.gender === 'F' ? '女' : '-' }}</template></el-table-column>
        <el-table-column prop="age" label="年龄" width="60" />
        <el-table-column prop="phone" label="手机号" width="120" />
        <el-table-column prop="inpatientNo" label="住院号" width="120" />
        <el-table-column label="绑定" width="80">
          <template #default="{ row }"><el-tag size="small" :type="row.bound ? 'success' : 'info'">{{ row.bound ? '已绑定' : '未绑定' }}</el-tag></template>
        </el-table-column>
        <el-table-column label="科室" width="90"><template #default="{ row }">{{ row.deptName || '-' }}</template></el-table-column>
        <el-table-column label="主管医护" width="100"><template #default="{ row }">{{ row.doctorName || '-' }}</template></el-table-column>
        <el-table-column label="家属" width="140"><template #default="{ row }">{{ row.familyName ? `${row.familyName}（${row.familyRelation || '-'}）` : '-' }}</template></el-table-column>
        <el-table-column prop="status" label="状态" width="80" />
        <el-table-column label="操作" width="90">
          <template #default="{ row }"><el-button type="primary" link @click="openDetail(row)">详情</el-button></template>
        </el-table-column>
      </el-table>
    </div>

    <el-dialog v-model="createVisible" title="新建患者档案" width="560px">
      <el-form label-width="90px">
        <div class="grid2">
          <el-form-item label="姓名" required><el-input v-model="createForm.name" /></el-form-item>
          <el-form-item label="性别" required>
            <el-select v-model="createForm.gender" style="width:100%"><el-option label="男" value="M" /><el-option label="女" value="F" /></el-select>
          </el-form-item>
          <el-form-item label="年龄"><el-input-number v-model="createForm.age" :min="0" :max="120" /></el-form-item>
          <el-form-item label="手机号" required><el-input v-model="createForm.phone" maxlength="11" /></el-form-item>
          <el-form-item label="住院号" required><el-input v-model="createForm.inpatientNo" /></el-form-item>
          <el-form-item label="住址"><el-input v-model="createForm.address" /></el-form-item>
          <el-form-item label="家属姓名"><el-input v-model="createForm.familyName" /></el-form-item>
          <el-form-item label="与患者关系"><el-input v-model="createForm.familyRelation" placeholder="如 子女 / 配偶" /></el-form-item>
          <el-form-item label="家属电话"><el-input v-model="createForm.familyPhone" maxlength="11" /></el-form-item>
        </div>
      </el-form>
      <template #footer>
        <el-button @click="createVisible = false">取消</el-button>
        <el-button type="primary" @click="createPatient">保存</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="editVisible" title="编辑患者档案" width="560px">
      <el-form label-width="90px">
        <div class="grid2">
          <el-form-item label="姓名" required><el-input v-model="editForm.name" /></el-form-item>
          <el-form-item label="性别" required>
            <el-select v-model="editForm.gender" style="width:100%"><el-option label="男" value="M" /><el-option label="女" value="F" /></el-select>
          </el-form-item>
          <el-form-item label="年龄"><el-input-number v-model="editForm.age" :min="0" :max="120" /></el-form-item>
          <el-form-item label="手机号" required><el-input v-model="editForm.phone" maxlength="11" :disabled="!!detail.bound" /></el-form-item>
          <el-form-item label="住院号" required><el-input v-model="editForm.inpatientNo" /></el-form-item>
          <el-form-item label="住址"><el-input v-model="editForm.address" /></el-form-item>
          <el-form-item label="家属姓名"><el-input v-model="editForm.familyName" /></el-form-item>
          <el-form-item label="与患者关系"><el-input v-model="editForm.familyRelation" placeholder="如 子女 / 配偶" /></el-form-item>
          <el-form-item label="家属电话"><el-input v-model="editForm.familyPhone" maxlength="11" /></el-form-item>
        </div>
        <div v-if="detail.bound" class="muted">已绑定患者不可修改手机号（手机号即患者登录账号）</div>
      </el-form>
      <template #footer>
        <el-button @click="editVisible = false">取消</el-button>
        <el-button type="primary" @click="saveEdit">保存</el-button>
      </template>
    </el-dialog>

    <el-drawer v-model="drawer" :title="`患者详情 · ${detail.name || ''}`" size="820px">
      <el-tabs v-model="tab" @tab-change="onTabChange">
        <el-tab-pane label="档案与绑定" name="info">
          <div class="flex gap8 mb12">
            <el-button type="primary" size="small" @click="openEdit">编辑基本信息与家属信息</el-button>
          </div>
          <el-descriptions :column="2" border size="small">
            <el-descriptions-item label="姓名">{{ detail.name }}</el-descriptions-item>
            <el-descriptions-item label="性别/年龄">{{ detail.gender === 'F' ? '女' : '男' }} / {{ detail.age || '-' }}</el-descriptions-item>
            <el-descriptions-item label="手机号">{{ detail.phone }}</el-descriptions-item>
            <el-descriptions-item label="住院号">{{ detail.inpatientNo }}</el-descriptions-item>
            <el-descriptions-item label="科室">{{ detail.deptName || '-' }}</el-descriptions-item>
            <el-descriptions-item label="主管医护">{{ detail.doctorName || '未指派' }}</el-descriptions-item>
            <el-descriptions-item label="绑定状态">{{ detail.bound ? '已绑定' : '未绑定' }}</el-descriptions-item>
            <el-descriptions-item label="住址">{{ detail.address || '-' }}</el-descriptions-item>
            <el-descriptions-item label="家属姓名">{{ detail.familyName || '-' }}</el-descriptions-item>
            <el-descriptions-item label="与患者关系">{{ detail.familyRelation || '-' }}</el-descriptions-item>
            <el-descriptions-item label="家属电话">{{ detail.familyPhone || '-' }}</el-descriptions-item>
            <el-descriptions-item label="档案状态">{{ detail.status === 'ACTIVE' ? '正常' : (detail.status || '-') }}</el-descriptions-item>
          </el-descriptions>

          <div class="sub-title">绑定码</div>
          <div class="muted">{{ detail.bound ? '该患者已完成绑定（与主管医护一对一）' : '绑定码由患者在患者端「生成绑定码」页出示，请医生/护士在「扫码绑定」页扫码或输入 6 位码确认。' }}</div>

          <div class="sub-title">改绑主管医护</div>
          <div class="flex gap8">
            <el-select v-model="rebindForm.newDoctorId" placeholder="选择目标医护" style="width:200px" :disabled="!isHead">
              <el-option v-for="d in doctors" :key="d.id" :label="`${d.realName}（${d.username}）`" :value="d.id" />
            </el-select>
            <el-input v-model="rebindForm.reason" placeholder="改绑原因（必填）" style="flex:1" :disabled="!isHead" />
            <el-button type="primary" :disabled="!isHead" @click="doRebind">改绑</el-button>
          </div>
          <div v-if="!isHead" class="muted mt12">仅科室负责人可查看医护列表并改绑</div>

          <div class="sub-title">绑定历史</div>
          <el-table :data="detail.bindings || []" size="small">
            <el-table-column prop="doctorId" label="医护ID" width="80" />
            <el-table-column prop="status" label="状态" width="100" />
            <el-table-column label="绑定时间" width="160"><template #default="{ row }">{{ fmtDate(row.boundAt) }}</template></el-table-column>
            <el-table-column prop="releaseReason" label="解绑原因" />
          </el-table>
        </el-tab-pane>

        <el-tab-pane label="手术与造口信息" name="surgery">
          <el-form label-width="110px" size="small">
            <div class="grid2">
              <el-form-item label="住院号"><el-input v-model="surgeryForm.inpatientNo" /></el-form-item>
              <el-form-item label="姓名"><el-input v-model="surgeryForm.name" /></el-form-item>
              <el-form-item label="年龄"><el-input-number v-model="surgeryForm.age" :min="0" :max="120" /></el-form-item>
              <el-form-item label="性别"><el-select v-model="surgeryForm.gender"><el-option label="男" value="M" /><el-option label="女" value="F" /></el-select></el-form-item>
              <el-form-item label="电话"><el-input v-model="surgeryForm.phone" /></el-form-item>
              <el-form-item label="手术名称"><el-input v-model="surgeryForm.surgeryName" /></el-form-item>
              <el-form-item label="手术日期"><el-date-picker v-model="surgeryForm.surgeryDate" type="date" value-format="YYYY-MM-DD" style="width:100%" /></el-form-item>
              <el-form-item label="出院日期"><el-date-picker v-model="surgeryForm.dischargeDate" type="date" value-format="YYYY-MM-DD" style="width:100%" /></el-form-item>
              <el-form-item label="造口类型"><el-select v-model="surgeryForm.stomaType"><el-option v-for="t in stomaTypes" :key="t" :label="t" :value="t" /></el-select></el-form-item>
              <el-form-item label="造口性质"><el-select v-model="surgeryForm.stomaNature"><el-option label="临时性" value="临时性" /><el-option label="永久性" value="永久性" /></el-select></el-form-item>
              <el-form-item label="造口位置"><el-input v-model="surgeryForm.stomaPosition" /></el-form-item>
              <el-form-item label="原发病"><el-input v-model="surgeryForm.primaryDisease" /></el-form-item>
            </div>
            <el-form-item label="并发症"><el-input v-model="surgeryForm.complications" type="textarea" :rows="2" /></el-form-item>
            <el-button type="primary" @click="saveSurgery">保存手术信息</el-button>
          </el-form>
        </el-tab-pane>

        <el-tab-pane label="随访计划" name="plans">
          <div class="flex gap8 mb12">
            <el-button type="primary" :disabled="(detail.plans || []).length > 0" @click="genPlans">按出院日生成随访计划（D0/D7/D30/D90/D180）</el-button>
            <el-button @click="loadDetail">刷新</el-button>
          </div>
          <el-table :data="detail.plans || []" size="small">
            <el-table-column prop="timepoint" label="时点" width="70" />
            <el-table-column prop="planDate" label="计划日" width="100" />
            <el-table-column prop="mode" label="方式" width="80" />
            <el-table-column label="状态" width="90">
              <template #default="{ row }"><el-tag size="small" :type="planType(row.status)">{{ planLabel(row.status) }}</el-tag></template>
            </el-table-column>
            <el-table-column label="完成时间" width="140"><template #default="{ row }">{{ fmtDate(row.completedAt) }}</template></el-table-column>
            <el-table-column label="补录/原因"><template #default="{ row }">{{ row.makeup ? '补录：' + (row.lateReason || '') : '-' }}</template></el-table-column>
          </el-table>
        </el-tab-pane>

        <el-tab-pane label="出院前评估" name="assess">
          <el-form label-width="120px" size="small">
            <el-form-item label="造口局部与身体状况" required><el-input v-model="assessForm.dimLocal" type="textarea" :rows="2" placeholder="造口黏膜颜色、血运、周围皮肤、渗漏等" /></el-form-item>
            <el-form-item label="自我护理准备" required><el-input v-model="assessForm.dimSelfCare" type="textarea" :rows="2" placeholder="更换造口袋意愿与步骤掌握情况" /></el-form-item>
            <el-form-item label="疾病与造口知识" required><el-input v-model="assessForm.dimKnowledge" type="textarea" :rows="2" placeholder="饮食、活动、并发症识别、复诊安排" /></el-form-item>
            <el-form-item label="心理与社会支持" required><el-input v-model="assessForm.dimPsycho" type="textarea" :rows="2" placeholder="情绪状态、家庭支持" /></el-form-item>
            <el-form-item label="硬性指标" required>
              <el-switch v-model="assessForm.independentChange" active-text="独立完成1次造口袋更换" inactive-text="未达标" />
            </el-form-item>
            <el-form-item label="出院结论">
              <el-radio-group v-model="assessForm.conclusion" :disabled="!assessForm.independentChange">
                <el-radio label="ELIGIBLE">可出院</el-radio>
                <el-radio label="DEFER">暂缓出院</el-radio>
              </el-radio-group>
            </el-form-item>
            <template v-if="!assessForm.independentChange || assessForm.conclusion === 'DEFER'">
              <el-form-item label="未达标/暂缓原因" required><el-input v-model="assessForm.deferReason" /></el-form-item>
              <el-form-item label="复评日期" required><el-date-picker v-model="assessForm.recheckDate" type="date" value-format="YYYY-MM-DD" style="width:200px" /></el-form-item>
            </template>
            <el-button type="primary" @click="saveAssessment">提交评估</el-button>
          </el-form>
          <div class="sub-title">评估记录</div>
          <el-table :data="assessList" size="small">
            <el-table-column label="时间" width="140"><template #default="{ row }">{{ fmtDate(row.createdAt) }}</template></el-table-column>
            <el-table-column prop="assessorName" label="评估人" width="80" />
            <el-table-column label="硬性指标" width="90"><template #default="{ row }">{{ row.independentChange ? '合格' : '不合格' }}</template></el-table-column>
            <el-table-column label="结论" width="90"><template #default="{ row }"><el-tag size="small" :type="row.conclusion === 'ELIGIBLE' ? 'success' : 'warning'">{{ row.conclusion === 'ELIGIBLE' ? '可出院' : '暂缓出院' }}</el-tag></template></el-table-column>
            <el-table-column label="原因/复评"><template #default="{ row }">{{ row.deferReason || '-' }} {{ row.recheckDate ? '（复评 ' + row.recheckDate + '）' : '' }}</template></el-table-column>
          </el-table>
        </el-tab-pane>

        <el-tab-pane label="出院宣教" name="edu">
          <el-form label-width="90px" size="small">
            <el-form-item label="宣教内容" required>
              <el-checkbox-group v-model="dischargeForm.contents">
                <el-checkbox v-for="c in eduContents" :key="c" :label="c">{{ c }}</el-checkbox>
              </el-checkbox-group>
            </el-form-item>
            <el-form-item label="宣教方式" required>
              <el-radio-group v-model="dischargeForm.mode"><el-radio label="口头" /><el-radio label="示范" /><el-radio label="手册" /><el-radio label="视频" /></el-radio-group>
            </el-form-item>
            <el-form-item label="复述结果" required>
              <el-radio-group v-model="dischargeForm.retellResult"><el-radio label="MASTERED">已掌握</el-radio><el-radio label="RETEACH">需再宣教</el-radio></el-radio-group>
            </el-form-item>
            <template v-if="dischargeForm.retellResult === 'RETEACH'">
              <el-form-item label="复评计划" required><el-input v-model="dischargeForm.recheckPlan" placeholder="如：出院后3天电话复述更换步骤" /></el-form-item>
              <el-form-item label="复评日期" required><el-date-picker v-model="dischargeForm.recheckDate" type="date" value-format="YYYY-MM-DD" style="width:200px" /></el-form-item>
            </template>
            <el-button type="primary" @click="saveDischarge">保存宣教记录</el-button>
          </el-form>
          <div class="sub-title">宣教记录</div>
          <el-table :data="dischargeList" size="small">
            <el-table-column label="时间" width="140"><template #default="{ row }">{{ fmtDate(row.taughtAt) }}</template></el-table-column>
            <el-table-column prop="mode" label="方式" width="70" />
            <el-table-column prop="content" label="内容" />
            <el-table-column label="复述" width="90"><template #default="{ row }">{{ row.retellResult === 'MASTERED' ? '已掌握' : '需再宣教' }}</template></el-table-column>
            <el-table-column label="复评"><template #default="{ row }">{{ row.recheckPlan || '-' }} {{ row.recheckDate ? '（' + row.recheckDate + '）' : '' }} {{ row.recheckDone ? '✓已完成' : '' }}</template></el-table-column>
          </el-table>
        </el-tab-pane>

        <el-tab-pane label="康复报告" name="report">
          <ReportView v-if="detail.id" :patient-id="detail.id" />
        </el-tab-pane>
      </el-tabs>
    </el-drawer>
  </div>
</template>
<script setup>
import { onMounted, reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { get, post, put, fmtDate } from '../api'
import ReportView from './ReportView.vue'

const user = JSON.parse(localStorage.getItem('user_staff') || '{}')
const isHead = user.role === 'HEAD'
const list = ref([])
const keyword = ref('')
const loading = ref(false)
const createVisible = ref(false)
const createForm = reactive({ name: '', gender: 'M', age: 60, phone: '', inpatientNo: '', address: '', familyName: '', familyRelation: '', familyPhone: '' })
const editVisible = ref(false)
const editForm = reactive({ name: '', gender: 'M', age: 60, phone: '', inpatientNo: '', address: '', familyName: '', familyRelation: '', familyPhone: '' })
const drawer = ref(false)
const tab = ref('info')
const detail = reactive({})
const doctors = ref([])
const rebindForm = reactive({ newDoctorId: null, reason: '' })
const surgeryForm = reactive({})
const assessForm = reactive({ dimLocal: '', dimSelfCare: '', dimKnowledge: '', dimPsycho: '', independentChange: false, conclusion: 'ELIGIBLE', deferReason: '', recheckDate: '' })
const assessList = ref([])
const dischargeForm = reactive({ contents: [], mode: '口头', retellResult: 'MASTERED', recheckPlan: '', recheckDate: '' })
const dischargeList = ref([])
const stomaTypes = ['回肠造口', '结肠造口', '泌尿造口']
const eduContents = ['造口护理', '饮食', '活动', '并发症预警', '复诊时间']

const planLabel = s => ({ PENDING: '待随访', DONE: '已完成', OVERDUE: '逾期', RISK: '失访风险' }[s] || s)
const planType = s => ({ DONE: 'success', OVERDUE: 'warning', RISK: 'danger', PENDING: 'info' }[s] || 'info')

async function load() {
  loading.value = true
  try { list.value = await get('/api/patients', { keyword: keyword.value || undefined }) } catch (e) { ElMessage.error(e.message) } finally { loading.value = false }
}
async function createPatient() {
  try {
    await post('/api/patients', { ...createForm })
    ElMessage.success('建档成功')
    createVisible.value = false
    Object.assign(createForm, { name: '', gender: 'M', age: 60, phone: '', inpatientNo: '', address: '', familyName: '', familyRelation: '', familyPhone: '' })
    load()
  } catch (e) { ElMessage.error(e.message) }
}
function openEdit() {
  Object.assign(editForm, {
    name: detail.name || '', gender: detail.gender || 'M', age: detail.age, phone: detail.phone || '', inpatientNo: detail.inpatientNo || '',
    address: detail.address || '', familyName: detail.familyName || '', familyRelation: detail.familyRelation || '', familyPhone: detail.familyPhone || ''
  })
  editVisible.value = true
}
async function saveEdit() {
  try {
    await put(`/api/patients/${detail.id}`, { ...editForm })
    ElMessage.success('档案已保存')
    editVisible.value = false
    await loadDetail(detail.id)
    load()
  } catch (e) { ElMessage.error(e.message) }
}
async function openDetail(row) {
  drawer.value = true
  tab.value = 'info'
  Object.keys(detail).forEach(k => delete detail[k])
  await loadDetail(row.id)
  if (isHead && doctors.value.length === 0) {
    try { doctors.value = (await get('/api/admin/users', { role: 'DOCTOR' })).concat((await get('/api/admin/users', { role: 'HEAD' }))) } catch (e) {}
  }
}
async function loadDetail(id) {
  const pid = id || detail.id
  const d = await get(`/api/patients/${pid}`)
  Object.assign(detail, d)
  Object.assign(surgeryForm, d.surgery ? { ...d.surgery } : { inpatientNo: d.inpatientNo, name: d.name, age: d.age, gender: d.gender, phone: d.phone, stomaType: '回肠造口', stomaNature: '临时性' })
}
async function onTabChange(name) {
  if (name === 'assess') assessList.value = await get(`/api/patients/${detail.id}/assessments`)
  if (name === 'edu') dischargeList.value = await get(`/api/patients/${detail.id}/discharge-edu`)
}
async function doRebind() {
  if (!rebindForm.newDoctorId) return ElMessage.warning('请选择目标医护')
  try {
    await post(`/api/patients/${detail.id}/rebind`, { ...rebindForm })
    ElMessage.success('改绑成功')
    rebindForm.newDoctorId = null; rebindForm.reason = ''
    await loadDetail()
    load()
  } catch (e) { ElMessage.error(e.message) }
}
async function saveSurgery() {
  try { await put(`/api/patients/${detail.id}/surgery`, { ...surgeryForm }); ElMessage.success('手术信息已保存'); await loadDetail() } catch (e) { ElMessage.error(e.message) }
}
async function genPlans() {
  try { await post(`/api/patients/${detail.id}/plans/generate`); ElMessage.success('随访计划已生成'); await loadDetail() } catch (e) { ElMessage.error(e.message) }
}
async function saveAssessment() {
  try {
    await post(`/api/patients/${detail.id}/assessments`, { ...assessForm })
    ElMessage.success('评估已提交')
    assessList.value = await get(`/api/patients/${detail.id}/assessments`)
    Object.assign(assessForm, { dimLocal: '', dimSelfCare: '', dimKnowledge: '', dimPsycho: '', independentChange: false, conclusion: 'ELIGIBLE', deferReason: '', recheckDate: '' })
  } catch (e) { ElMessage.error(e.message) }
}
async function saveDischarge() {
  if (dischargeForm.contents.length === 0) return ElMessage.warning('请选择宣教内容')
  try {
    await post(`/api/patients/${detail.id}/discharge-edu`, { content: dischargeForm.contents.join('、'), mode: dischargeForm.mode, retellResult: dischargeForm.retellResult, recheckPlan: dischargeForm.recheckPlan, recheckDate: dischargeForm.recheckDate || null })
    ElMessage.success('宣教记录已保存')
    dischargeList.value = await get(`/api/patients/${detail.id}/discharge-edu`)
    Object.assign(dischargeForm, { contents: [], mode: '口头', retellResult: 'MASTERED', recheckPlan: '', recheckDate: '' })
  } catch (e) { ElMessage.error(e.message) }
}
onMounted(load)
</script>
<style scoped>
.sub-title { font-weight: 600; font-size: 13px; margin: 18px 0 8px; padding-left: 8px; border-left: 3px solid #409eff; }
.grid2 { display: grid; grid-template-columns: 1fr 1fr; column-gap: 12px; }
.code-box { background: #ecf5ff; border: 1px dashed #a0cfff; border-radius: 6px; padding: 6px 12px; font-size: 13px; }
.code-box b { font-size: 18px; color: #409eff; letter-spacing: 2px; }
@media (max-width: 768px) {
  .grid2 { grid-template-columns: 1fr; }
}
</style>
