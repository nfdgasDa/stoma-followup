import { createRouter, createWebHashHistory } from 'vue-router'

// 离线演示版：包含管理端与患者端全部页面，hash 路由可直接双击 HTML 打开
// 入口文件 offline.html（患者端）/ offline-staff.html（管理端）通过 window.__OFFLINE_ENTRY__ 指定首页
const entry = typeof window !== 'undefined' && window.__OFFLINE_ENTRY__ === 'staff' ? 'staff' : 'patient'

const routes = [
  { path: '/', redirect: entry === 'staff' ? '/staff' : '/patient' },
  { path: '/staff/login', component: () => import('../staff/StaffLogin.vue') },
  { path: '/staff/bind', component: () => import('../staff/BindConfirm.vue') },
  {
    path: '/staff', component: () => import('../staff/StaffLayout.vue'),
    children: [
      { path: '', component: () => import('../staff/Dashboard.vue') },
      { path: 'patients', component: () => import('../staff/Patients.vue') },
      { path: 'followups', component: () => import('../staff/Followups.vue') },
      { path: 'warnings', component: () => import('../staff/Warnings.vue') },
      { path: 'scales', component: () => import('../staff/Scales.vue') },
      { path: 'edu', component: () => import('../staff/Edu.vue') },
      { path: 'tickets', component: () => import('../staff/Tickets.vue') },
      { path: 'ai', component: () => import('../staff/AiConfig.vue') },
      { path: 'activities', component: () => import('../staff/Activities.vue') },
      { path: 'survey', component: () => import('../staff/Survey.vue') },
      { path: 'system', component: () => import('../staff/System.vue') }
    ]
  },
  { path: '/patient/login', component: () => import('../patient/PatientLogin.vue') },
  { path: '/patient/bind-code', component: () => import('../patient/PBindCode.vue') },
  { path: '/patient/register', component: () => import('../patient/PRegister.vue') },
  {
    path: '/patient', component: () => import('../patient/PatientLayout.vue'),
    children: [
      { path: '', name: 'patient-home', component: () => import('../patient/PHome.vue') },
      { path: 'plans', name: 'patient-plans', component: () => import('../patient/PPlans.vue') },
      { path: 'edu', name: 'patient-edu', component: () => import('../patient/PEdu.vue') },
      { path: 'consult', name: 'patient-consult', component: () => import('../patient/PConsult.vue') },
      { path: 'mine', name: 'patient-mine', component: () => import('../patient/PMine.vue') }
    ]
  },
  { path: '/patient/plan/:id', component: () => import('../patient/PPlanDetail.vue') },
  { path: '/patient/activities', component: () => import('../patient/PActivities.vue') },
  { path: '/patient/survey', component: () => import('../patient/PSurvey.vue') },
  { path: '/patient/report', component: () => import('../patient/PReport.vue') },
  { path: '/patient/edu/:id', component: () => import('../patient/PEduDetail.vue') }
]

const router = createRouter({ history: createWebHashHistory(), routes })
router.beforeEach((to) => {
  if (to.path.startsWith('/staff') && !to.path.endsWith('/login') && !localStorage.getItem('token_staff')) {
    return { path: '/staff/login', query: { redirect: to.fullPath } }
  }
  if (to.path.startsWith('/patient') && !to.path.endsWith('/login') && to.path !== '/patient/bind-code' && to.path !== '/patient/register' && !localStorage.getItem('token_patient')) {
    return '/patient/login'
  }
  if (to.path.endsWith('/login')) {
    const sc = to.path.startsWith('/staff') ? 'staff' : 'patient'
    if (localStorage.getItem('token_' + sc)) {
      const redirect = typeof to.query.redirect === 'string' ? to.query.redirect : ''
      if (sc === 'staff' && redirect.startsWith('/staff')) return redirect
      return to.path.replace('/login', '')
    }
  }
  return true
})
export default router
