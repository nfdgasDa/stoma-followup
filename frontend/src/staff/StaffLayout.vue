<template>
  <el-container class="layout">
    <el-aside width="206px" class="aside">
      <div class="brand">
        <div class="logo">造</div>
        <div>
          <div class="name">造口随访管理</div>
          <div class="sub">医护工作台</div>
        </div>
      </div>
      <el-menu :default-active="$route.path" router class="menu" background-color="#1f2d3d" text-color="#c0c8d2" active-text-color="#ffffff">
        <el-menu-item index="/staff"><span>工作台</span></el-menu-item>
        <el-menu-item index="/staff/patients"><span>患者管理</span></el-menu-item>
        <el-menu-item index="/staff/bind"><span>扫码绑定</span></el-menu-item>
        <el-menu-item index="/staff/followups"><span>随访执行</span></el-menu-item>
        <el-menu-item index="/staff/warnings"><span>预警处理</span></el-menu-item>
        <el-menu-item index="/staff/scales"><span>随访量表</span></el-menu-item>
        <el-menu-item index="/staff/edu"><span>健康宣教</span></el-menu-item>
        <el-menu-item index="/staff/tickets"><span>人工咨询工单</span></el-menu-item>
        <el-menu-item v-if="isHead" index="/staff/ai"><span>AI 知识库与配置</span></el-menu-item>
        <el-menu-item index="/staff/activities"><span>公益活动</span></el-menu-item>
        <el-menu-item index="/staff/survey"><span>满意度与报告</span></el-menu-item>
        <el-menu-item v-if="isHead" index="/staff/system"><span>系统管理</span></el-menu-item>
      </el-menu>
    </el-aside>
    <el-container>
      <el-header class="header">
        <div class="grow muted">{{ roleLabel }} · {{ user.realName }}</div>
        <el-button size="small" @click="pwdVisible = true">修改密码</el-button>
        <el-button size="small" type="danger" plain @click="logout">退出</el-button>
      </el-header>
      <el-main class="main">
        <router-view />
      </el-main>
    </el-container>

    <el-dialog v-model="pwdVisible" title="修改密码" width="380px">
      <el-form label-width="80px">
        <el-form-item label="原密码"><el-input v-model="pwd.oldPassword" type="password" show-password /></el-form-item>
        <el-form-item label="新密码"><el-input v-model="pwd.newPassword" type="password" show-password /></el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="pwdVisible = false">取消</el-button>
        <el-button type="primary" @click="changePwd">保存</el-button>
      </template>
    </el-dialog>
  </el-container>
</template>
<script setup>
import { computed, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { post } from '../api'
import { ElMessage } from 'element-plus'

const router = useRouter()
const user = JSON.parse(localStorage.getItem('user_staff') || '{}')
const roleLabel = computed(() => user.role === 'HEAD' ? '科室负责人' : '医护')
const isHead = user.role === 'HEAD'
const pwdVisible = ref(false)
const pwd = reactive({ oldPassword: '', newPassword: '' })

async function changePwd() {
  try {
    await post('/api/auth/change-password', pwd, 'staff')
    ElMessage.success('密码已修改')
    pwdVisible.value = false
    pwd.oldPassword = ''; pwd.newPassword = ''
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
.layout { height: 100%; }
.aside { background: #1f2d3d; color: #fff; }
.brand { display: flex; align-items: center; gap: 10px; padding: 16px 14px; }
.logo { width: 34px; height: 34px; border-radius: 8px; background: #409eff; display: flex; align-items: center; justify-content: center; font-weight: 700; }
.brand .name { font-size: 15px; font-weight: 600; }
.brand .sub { font-size: 11px; color: #8ea0b5; }
.menu { border-right: none; }
.menu .el-menu-item { height: 44px; line-height: 44px; }
.menu .el-menu-item.is-active { background: #409eff !important; }
.header { display: flex; align-items: center; gap: 10px; background: #fff; border-bottom: 1px solid #ebeef5; height: 52px; }
.main { padding: 0; overflow: auto; }
</style>
