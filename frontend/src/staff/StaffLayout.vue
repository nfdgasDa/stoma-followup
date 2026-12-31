<template>
  <div class="layout-root">
    <!-- 桌面端 -->
    <el-container v-if="!isMobile" class="layout">
      <el-aside width="206px" class="aside">
        <div class="brand">
          <div class="logo">造</div>
          <div>
            <div class="name">造口随访管理</div>
            <div class="sub">{{ isHead ? '管理工作台' : '医护工作台' }}</div>
          </div>
        </div>
        <el-menu :default-active="activeMenu" router class="menu" background-color="#1f2d3d" text-color="#c0c8d2" active-text-color="#ffffff">
          <template v-if="isHead">
            <el-menu-item-group v-for="g in adminGroups" :key="g.title" :title="g.title">
              <el-menu-item v-for="m in g.items" :key="m.index" :index="m.index"><span>{{ m.label }}</span></el-menu-item>
            </el-menu-item-group>
          </template>
          <el-menu-item v-else v-for="m in visibleMenus" :key="m.path" :index="m.path"><span>{{ m.label }}</span></el-menu-item>
        </el-menu>
      </el-aside>
      <el-container class="inner">
        <el-header class="header">
          <div class="grow muted">{{ roleLabel }} · {{ user.realName }}</div>
          <el-button v-if="!isHead" size="small" type="primary" plain @click="router.push('/staff/bind')">扫码绑定</el-button>
          <el-button size="small" @click="pwdVisible = true">修改密码</el-button>
          <el-button size="small" type="danger" plain @click="logout">退出</el-button>
        </el-header>
        <el-main class="main">
          <router-view />
        </el-main>
      </el-container>
    </el-container>

    <!-- 移动端 -->
    <div v-else class="m-layout">
      <header class="header m-header">
        <button class="hamburger" aria-label="打开菜单" @click="drawer = true">
          <span></span><span></span><span></span>
        </button>
        <div class="m-title">{{ isHead ? '造口随访管理端' : '造口随访工作台' }}</div>
        <el-button v-if="!isHead" size="small" type="primary" @click="router.push('/staff/bind')">扫码</el-button>
        <el-button size="small" plain @click="logout">退出</el-button>
      </header>
      <main class="main m-main">
        <router-view />
      </main>
      <el-drawer v-model="drawer" direction="ltr" size="228px" :with-header="false" class="menu-drawer">
        <div class="drawer-aside">
          <div class="brand">
            <div class="logo">造</div>
            <div>
              <div class="name">造口随访管理</div>
              <div class="sub">{{ roleLabel }} · {{ user.realName }}</div>
            </div>
          </div>
          <el-menu :default-active="activeMenu" router class="menu" background-color="#1f2d3d" text-color="#c0c8d2" active-text-color="#ffffff" @select="drawer = false">
            <template v-if="isHead">
              <el-menu-item-group v-for="g in adminGroups" :key="g.title" :title="g.title">
                <el-menu-item v-for="m in g.items" :key="m.index" :index="m.index"><span>{{ m.label }}</span></el-menu-item>
              </el-menu-item-group>
            </template>
            <el-menu-item v-else v-for="m in visibleMenus" :key="m.path" :index="m.path"><span>{{ m.label }}</span></el-menu-item>
          </el-menu>
          <div class="drawer-foot">
            <el-button class="drawer-btn" @click="drawer = false; pwdVisible = true">修改密码</el-button>
          </div>
        </div>
      </el-drawer>
    </div>

    <el-dialog v-model="pwdVisible" title="修改密码" :width="isMobile ? '90%' : '380px'">
      <el-form label-position="top" @submit.prevent>
        <el-form-item label="原密码"><el-input v-model="pwd.oldPassword" type="password" show-password /></el-form-item>
        <el-form-item label="新密码"><el-input v-model="pwd.newPassword" type="password" show-password /></el-form-item>
        <el-form-item label="确认新密码"><el-input v-model="pwd.confirm" type="password" show-password /></el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="pwdVisible = false">取消</el-button>
        <el-button type="primary" @click="changePwd">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>
<script setup>
import { computed, onMounted, onUnmounted, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { get, post } from '../api'
import { ElMessage } from 'element-plus'

const router = useRouter()
const route = useRoute()
const user = JSON.parse(localStorage.getItem('user_staff') || '{}')
const roleLabel = computed(() => user.role === 'HEAD' ? '科室负责人' : '医护')
const isHead = user.role === 'HEAD'

const ALL_MENUS = ['dashboard', 'patients', 'bind', 'followups', 'warnings', 'scales', 'edu', 'tickets', 'ai', 'activities', 'survey', 'system']
const ALL_OPS = ['patient:edit', 'bind:confirm', 'followup:execute', 'warning:handle', 'ticket:reply', 'survey:push', 'activity:signup', 'scale:manage', 'edu:manage', 'ai:manage', 'survey:manage', 'activity:manage', 'user:manage', 'org:manage', 'dict:manage', 'role:manage', 'log:view']
const perms = ref(Array.isArray(user.permissions) ? user.permissions : (isHead ? [...ALL_MENUS, ...ALL_OPS] : ['dashboard', 'patients', 'bind', 'followups', 'warnings', 'scales', 'edu', 'tickets', 'ai', 'activities', 'survey']))
const menus = [
  { path: '/staff', label: '工作台', perm: 'dashboard' },
  { path: '/staff/patients', label: '患者管理', perm: 'patients' },
  { path: '/staff/bind', label: '扫码绑定', perm: 'bind' },
  { path: '/staff/followups', label: '随访执行', perm: 'followups' },
  { path: '/staff/warnings', label: '预警处理', perm: 'warnings' },
  { path: '/staff/scales', label: '随访量表', perm: 'scales' },
  { path: '/staff/edu', label: '健康宣教', perm: 'edu' },
  { path: '/staff/tickets', label: '人工咨询工单', perm: 'tickets' },
  { path: '/staff/ai', label: 'AI 知识库与配置', perm: 'ai' },
  { path: '/staff/activities', label: '公益活动', perm: 'activities' },
  { path: '/staff/survey', label: '满意度与报告', perm: 'survey' },
  { path: '/staff/system', label: '系统管理', perm: 'system' }
]
const visibleMenus = computed(() => menus.filter(m => perms.value.includes(m.perm)))

// 管理端（科室负责人）：按设计文档五组侧栏组织，不提供患者个人业务入口与扫码绑定
const adminGroupsRaw = [
  { title: '工作导航', items: [{ index: '/staff', label: '统计概览', perm: 'dashboard' }] },
  { title: '业务管理', items: [
    { index: '/staff/patients', label: '患者管理', perm: 'patients' },
    { index: '/staff/followups', label: '随访管理', perm: 'followups' },
    { index: '/staff/warnings', label: '预警处理', perm: 'warnings' },
    { index: '/staff/tickets', label: '人工咨询工单', perm: 'tickets' }
  ] },
  { title: '基础数据', items: [
    { index: '/staff/system?tab=hospitals', label: '医院管理', perm: 'org:manage' },
    { index: '/staff/system?tab=staff', label: '医护人员管理', perm: 'user:manage' }
  ] },
  { title: '系统管理', items: [
    { index: '/staff/system?tab=users', label: '用户管理', perm: 'user:manage' },
    { index: '/staff/system?tab=roles', label: '角色与权限', perm: 'role:manage' },
    { index: '/staff/system?tab=dicts', label: '数据字典', perm: 'dict:manage' },
    { index: '/staff/system?tab=logs', label: '操作日志', perm: 'log:view' }
  ] },
  { title: '业务配置', items: [
    { index: '/staff/scales', label: '量表与评分规则', perm: 'scales' },
    { index: '/staff/edu', label: '健康宣教', perm: 'edu' },
    { index: '/staff/ai', label: 'AI 知识库与配置', perm: 'ai' },
    { index: '/staff/survey', label: '满意度问卷', perm: 'survey' },
    { index: '/staff/activities', label: '公益活动', perm: 'activities' }
  ] }
]
const adminGroups = computed(() => adminGroupsRaw.map(g => ({ title: g.title, items: g.items.filter(i => perms.value.includes(i.perm)) })).filter(g => g.items.length))
async function loadPerms() {
  try {
    const me = await get('/api/auth/me')
    if (Array.isArray(me.permissions)) {
      perms.value = me.permissions
      const saved = JSON.parse(localStorage.getItem('user_staff') || '{}')
      saved.permissions = me.permissions
      localStorage.setItem('user_staff', JSON.stringify(saved))
    }
  } catch (e) {}
}
const activeMenu = computed(() => {
  if (route.path === '/staff/system') return '/staff/system?tab=' + (TABS.includes(route.query.tab) ? route.query.tab : 'users')
  return route.path
})
const TABS = ['users', 'staff', 'hospitals', 'roles', 'dicts', 'logs']

// 窄屏判定：<768px 走移动端布局
const MQ = '(max-width: 768px)'
const isMobile = ref(typeof window !== 'undefined' ? window.matchMedia(MQ).matches : false)
let mql = null
const onMqChange = (e) => { isMobile.value = e.matches }
onMounted(() => {
  loadPerms()
  mql = window.matchMedia(MQ)
  isMobile.value = mql.matches
  if (mql.addEventListener) mql.addEventListener('change', onMqChange)
  else mql.addListener(onMqChange)
})
onUnmounted(() => {
  if (!mql) return
  if (mql.removeEventListener) mql.removeEventListener('change', onMqChange)
  else mql.removeListener(onMqChange)
})

const drawer = ref(false)
const pwdVisible = ref(false)
const pwd = reactive({ oldPassword: '', newPassword: '', confirm: '' })

async function changePwd() {
  if (!pwd.oldPassword || !pwd.newPassword) { ElMessage.warning('请填写原密码和新密码'); return }
  if (pwd.newPassword !== pwd.confirm) { ElMessage.warning('两次输入的新密码不一致'); return }
  try {
    await post('/api/auth/change-password', { oldPassword: pwd.oldPassword, newPassword: pwd.newPassword }, 'staff')
    ElMessage.success('密码已修改')
    pwdVisible.value = false
    pwd.oldPassword = ''; pwd.newPassword = ''; pwd.confirm = ''
  } catch (e) { ElMessage.error(e.message) }
}
async function logout() {
  try { await post('/api/auth/logout', {}, 'staff') } catch (e) {}
  localStorage.removeItem('token_staff')
  localStorage.removeItem('user_staff')
  router.replace('/staff/login')
}
</script>
<style scoped>
.layout-root { height: 100%; }
.layout { height: 100%; }
.inner { min-width: 0; }
.aside { background: #1f2d3d; color: #fff; }
.brand { display: flex; align-items: center; gap: 10px; padding: 16px 14px; }
.logo { width: 34px; height: 34px; border-radius: 8px; background: #409eff; display: flex; align-items: center; justify-content: center; font-weight: 700; }
.brand .name { font-size: 15px; font-weight: 600; }
.brand .sub { font-size: 11px; color: #8ea0b5; }
.menu { border-right: none; }
.menu .el-menu-item { height: 44px; line-height: 44px; }
.menu .el-menu-item.is-active { background: #409eff !important; }
.menu :deep(.el-menu-item-group__title) { color: #7d8da1; font-size: 11px; padding: 10px 0 4px 16px; }
.header { display: flex; align-items: center; gap: 10px; background: #fff; border-bottom: 1px solid #ebeef5; height: 52px; }
.main { padding: 0; overflow: auto; }

/* 移动端 */
.m-layout { height: 100%; display: flex; flex-direction: column; }
.m-header { height: 48px; padding: 0 10px; gap: 8px; flex-shrink: 0; }
.m-header .m-title { flex: 1; font-size: 15px; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.m-header :deep(.el-button + .el-button) { margin-left: 0; }
.m-header :deep(.el-button) { padding: 6px 10px; }
.hamburger { width: 34px; height: 34px; padding: 7px 6px; border: none; background: transparent; display: flex; flex-direction: column; justify-content: space-between; cursor: pointer; flex-shrink: 0; }
.hamburger span { display: block; height: 2px; border-radius: 2px; background: #303133; }
.m-main { flex: 1; overflow: auto; -webkit-overflow-scrolling: touch; padding-bottom: env(safe-area-inset-bottom, 0); }
.drawer-aside { display: flex; flex-direction: column; height: 100%; background: #1f2d3d; }
.drawer-aside .menu { flex: 1; overflow-y: auto; }
.drawer-foot { padding: 12px; border-top: 1px solid rgba(255, 255, 255, .08); }
.drawer-btn { width: 100%; }
</style>
