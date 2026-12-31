<template>
  <div class="page">
    <div class="page-title">健康宣教</div>
    <div class="card">
      <el-tabs v-model="tab">
        <el-tab-pane label="宣教文章管理" name="articles">
          <div class="flex gap8 mb12">
            <el-radio-group v-model="status" size="small" @change="load">
              <el-radio-button label="">全部</el-radio-button>
              <el-radio-button label="DRAFT">草稿</el-radio-button>
              <el-radio-button label="PUBLISHED">已发布</el-radio-button>
              <el-radio-button label="OFFLINE">已下架</el-radio-button>
            </el-radio-group>
            <span class="grow" />
            <el-button v-if="isHead" type="primary" size="small" @click="openEdit()">新建文章</el-button>
          </div>
          <el-table :data="rows" v-loading="loading" size="small">
            <el-table-column label="标题" min-width="200">
              <template #default="{ row }">
                <el-tag v-if="row.article.pinned" type="warning" size="small" style="margin-right:4px">置顶</el-tag>{{ row.article.title }}
              </template>
            </el-table-column>
            <el-table-column label="分类" width="100"><template #default="{ row }">{{ row.article.category }}</template></el-table-column>
            <el-table-column label="来源" width="140"><template #default="{ row }">{{ row.article.source }}</template></el-table-column>
            <el-table-column label="状态" width="90">
              <template #default="{ row }"><el-tag size="small" :type="row.article.status === 'PUBLISHED' ? 'success' : row.article.status === 'DRAFT' ? 'info' : 'warning'">{{ stLabel(row.article.status) }}</el-tag></template>
            </el-table-column>
            <el-table-column prop="readCount" label="已读" width="70" />
            <el-table-column label="已推送" width="80"><template #default="{ row }">{{ row.pushCount || 0 }}</template></el-table-column>
            <el-table-column label="发布时间" width="140"><template #default="{ row }">{{ fmtDate(row.article.publishedAt) }}</template></el-table-column>
            <el-table-column v-if="isHead" label="操作" width="300">
              <template #default="{ row }">
                <el-button link type="primary" @click="openEdit(row.article)">编辑</el-button>
                <el-button v-if="row.article.status === 'PUBLISHED'" link type="success" @click="openPush(row.article)">推送给患者</el-button>
                <el-button v-if="row.article.status !== 'PUBLISHED'" link type="success" @click="publish(row.article)">发布</el-button>
                <el-button v-if="row.article.status === 'PUBLISHED' && !row.article.pinned" link type="warning" @click="pin(row.article)">置顶</el-button>
                <el-button v-if="row.article.status === 'PUBLISHED'" link type="danger" @click="offline(row.article)">下架</el-button>
                <el-button link @click="remove(row.article)">删除</el-button>
              </template>
            </el-table-column>
          </el-table>
        </el-tab-pane>
        <el-tab-pane label="出院宣教 / 再宣教待办" name="discharge">
          <el-table :data="todos" v-loading="todoLoading" size="small">
            <el-table-column label="患者 ID" width="90"><template #default="{ row }">{{ row.patientId }}</template></el-table-column>
            <el-table-column prop="content" label="宣教内容" />
            <el-table-column prop="mode" label="方式" width="70" />
            <el-table-column prop="recheckPlan" label="复评计划" />
            <el-table-column prop="recheckDate" label="复评日期" width="110" />
            <el-table-column label="操作" width="110">
              <template #default="{ row }"><el-button type="primary" link @click="finish(row)">标记复评完成</el-button></template>
            </el-table-column>
          </el-table>
          <el-empty v-if="!todoLoading && todos.length === 0" description="暂无待复评的出院宣教" :image-size="70" />
        </el-tab-pane>
      </el-tabs>
    </div>

    <el-dialog v-model="dlg" :title="form.id ? '编辑文章' : '新建文章'" width="620px">
      <el-form label-width="70px" size="small">
        <el-form-item label="标题" required><el-input v-model="form.title" /></el-form-item>
        <el-form-item label="分类"><el-input v-model="form.category" placeholder="造口护理 / 饮食 / 活动 / 并发症" /></el-form-item>
        <el-form-item label="正文" required><el-input v-model="form.content" type="textarea" :rows="6" /></el-form-item>
        <el-form-item label="视频链接"><el-input v-model="form.videoUrl" /></el-form-item>
        <el-form-item label="来源"><el-input v-model="form.source" /></el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dlg = false">取消</el-button>
        <el-button type="primary" @click="save">保存</el-button>
      </template>
    </el-dialog>
    <el-dialog v-model="pushDlg" :title="`推送宣教 · ${pushArticle?.title || ''}`" width="520px">
      <div class="muted mb12">选择接收患者（默认全部），推送后患者端“健康宣教”中可见；已下架文章不可见，展示与发布状态一致。</div>
      <div class="flex gap8 mb12">
        <el-button size="small" @click="selectAllPatients(true)">全选</el-button>
        <el-button size="small" @click="selectAllPatients(false)">清空</el-button>
        <span class="muted">已选 {{ pushPatients.length }} 人</span>
      </div>
      <el-checkbox-group v-model="pushPatients" style="display:flex;flex-direction:column;gap:4px;max-height:260px;overflow:auto">
        <el-checkbox v-for="p in patientOptions" :key="p.id" :label="p.id">{{ p.name }}（{{ p.inpatientNo }}）</el-checkbox>
      </el-checkbox-group>
      <template #footer>
        <el-button @click="pushDlg = false">取消</el-button>
        <el-button type="primary" @click="submitPush">推送</el-button>
      </template>
    </el-dialog>
  </div>
</template>
<script setup>
import { onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { get, post, put, del, fmtDate } from '../api'

const user = JSON.parse(localStorage.getItem('user_staff') || '{}')
const isHead = user.role === 'HEAD'
const tab = ref('articles')
const rows = ref([])
const status = ref('')
const loading = ref(false)
const todos = ref([])
const todoLoading = ref(false)
const dlg = ref(false)
const form = reactive({ id: null, title: '', category: '', content: '', videoUrl: '', source: '' })
const pushDlg = ref(false)
const pushArticle = ref(null)
const patientOptions = ref([])
const pushPatients = ref([])
function selectAllPatients(all) { pushPatients.value = all ? patientOptions.value.map(p => p.id) : [] }
async function openPush(a) {
  pushArticle.value = a
  try {
    patientOptions.value = await get('/api/patients')
    pushPatients.value = patientOptions.value.map(p => p.id)
  } catch (e) { ElMessage.error(e.message) }
  pushDlg.value = true
}
async function submitPush() {
  if (!pushPatients.value.length) return ElMessage.warning('请至少选择 1 位患者')
  try {
    const r = await post(`/api/edu/articles/${pushArticle.value.id}/push`, { patientIds: pushPatients.value })
    ElMessage.success(`已推送 ${r.pushed} 位患者（累计推送 ${r.pushCount} 人）`)
    pushDlg.value = false
    load()
  } catch (e) { ElMessage.error(e.message) }
}

const stLabel = s => ({ DRAFT: '草稿', PUBLISHED: '已发布', OFFLINE: '已下架' }[s] || s)

async function load() {
  loading.value = true
  try { rows.value = await get('/api/edu/articles', { status: status.value || undefined }) } catch (e) { ElMessage.error(e.message) } finally { loading.value = false }
}
async function loadTodos() {
  todoLoading.value = true
  try { todos.value = await get('/api/discharge-edu/todos') } catch (e) { ElMessage.error(e.message) } finally { todoLoading.value = false }
}
function openEdit(a) {
  Object.assign(form, a ? { id: a.id, title: a.title, category: a.category, content: a.content, videoUrl: a.videoUrl, source: a.source } : { id: null, title: '', category: '', content: '', videoUrl: '', source: '' })
  dlg.value = true
}
async function save() {
  if (!form.title || !form.content) return ElMessage.warning('标题和正文必填')
  try {
    if (form.id) await put(`/api/edu/articles/${form.id}`, form)
    else await post('/api/edu/articles', form)
    ElMessage.success('保存成功')
    dlg.value = false
    load()
  } catch (e) { ElMessage.error(e.message) }
}
async function publish(a) { try { await post(`/api/edu/articles/${a.id}/publish`); ElMessage.success('已发布，患者端可见'); load() } catch (e) { ElMessage.error(e.message) } }
async function offline(a) { try { await post(`/api/edu/articles/${a.id}/offline`); ElMessage.success('已下架'); load() } catch (e) { ElMessage.error(e.message) } }
async function pin(a) { try { await post(`/api/edu/articles/${a.id}/pin`); ElMessage.success('已置顶（原置顶自动取消）'); load() } catch (e) { ElMessage.error(e.message) } }
async function remove(a) {
  try {
    await ElMessageBox.confirm(`确定删除《${a.title}》？`, '提示', { type: 'warning' })
    await del(`/api/edu/articles/${a.id}`)
    ElMessage.success('已删除')
    load()
  } catch (e) { if (e !== 'cancel' && e?.message) ElMessage.error(e.message) }
}
async function finish(t) {
  try { await post(`/api/discharge-edu/${t.id}/finish`); ElMessage.success('已标记复评完成'); loadTodos() } catch (e) { ElMessage.error(e.message) }
}
onMounted(() => { load(); loadTodos() })
</script>
