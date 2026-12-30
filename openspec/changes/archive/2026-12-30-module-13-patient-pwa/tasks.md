# Tasks

## 1. PWA 资源
- [x] 1.1 生成患者端图标（192/512/180）并放入 `frontend/public/icons/`
- [x] 1.2 新增 `frontend/public/manifest.webmanifest`（名称、start_url、standalone、portrait、主题色、图标）
- [x] 1.3 新增 `frontend/public/sw.js`（预缓存外壳、导航网络优先回退、静态资源缓存优先、跳过 `/api/`）
- [x] 1.4 `index.html` 补 `viewport-fit=cover`、`theme-color`、`apple-mobile-web-app-*`、`apple-touch-icon`、`manifest` 链接
- [x] 1.5 `SecurityConfig` 放行 `/manifest.webmanifest`、`/sw.js`、`/icons/**`

## 2. 前端 App 化能力
- [x] 2.1 新增 `src/pwa.js`：SW 注册（安全上下文守卫）、`beforeinstallprompt`/独立模式/iOS/在线状态
- [x] 2.2 `main.js` 调用 `initPwa()`
- [x] 2.3 `PatientLayout.vue`：安全区（Tab 栏与内容区）、断网提示条
- [x] 2.4 `PHome.vue` / `PPlans.vue` / `PEdu.vue` / `PMine.vue`：下拉刷新（`van-pull-refresh` + 刷新反馈，失败不白屏）
- [x] 2.5 首页与“我的”页：安装入口（可安装时显示、iOS 手动引导、独立模式隐藏）
- [x] 2.6 `PatientLogin.vue` / `PBindCode.vue`：顶部安全区适配

## 3. 验收与归档
- [x] 3.1 构建前端并同步静态资源，重新打包后端并重启
- [x] 3.2 编写 `e2e/module-13-patient-pwa.mjs`（manifest/图标/sw 可达、元信息、SW 注册与离线壳、断网提示、安装入口、下拉刷新、安全区规则）
- [x] 3.3 `npm run verify` 全量接口验收 + `npm run verify:ui` 界面冒烟无报错
- [x] 3.4 更新 README，归档模块十三变更并提交
