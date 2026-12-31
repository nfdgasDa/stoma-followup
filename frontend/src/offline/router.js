import { createRouter, createWebHashHistory } from 'vue-router'

// 离线演示版只包含患者端页面，hash 路由可直接双击 HTML 打开
const routes = [
  { path: '/', redirect: '/patient' },
  { path: '/patient/login', component: () => import('../patient/PatientLogin.vue') },
  { path: '/patient/bind-code', component: () => import('../patient/PBindCode.vue') },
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
  if (to.path.startsWith('/patient') && !to.path.endsWith('/login') && to.path !== '/patient/bind-code' && !localStorage.getItem('token_patient')) {
    return '/patient/login'
  }
  if (to.path.endsWith('/login') && localStorage.getItem('token_patient')) return '/patient'
  return true
})
export default router
