# Proposal

## Why

患者端虽然已是 Vant 移动 H5（底部 Tab、无横向溢出），但仍是“网页”形态：没有图标和启动画面，无法添加到手机主屏幕像 App 一样打开；iPhone 刘海/底部横条会压住内容；列表页没有下拉刷新，患者每次都要退出重进；弱网或断网时页面直接白屏。患者（多为术后老年人及家属）在手机上需要一个能“装在桌面、点开就用、刷新顺手、断网可看”的移动端。

## What Changes

- **PWA 可安装**：新增 Web App Manifest（名称、图标、主题色、`start_url=/patient`、`display=standalone`、竖屏方向）、192/512/180 多尺寸图标；`index.html` 补 `theme-color`、`apple-mobile-web-app-*`、`apple-touch-icon` 元信息。
- **Service Worker 离线壳**：生产构建产物注册 `sw.js`，预缓存应用外壳（`index.html` 与构建静态资源），导航请求网络优先、失败回落缓存的 `index.html`，静态资源缓存优先；仅安全上下文（HTTPS 或 localhost）注册，非安全上下文静默跳过不报错。
- **安装引导**：捕获 `beforeinstallprompt`，在患者端首页/我的页展示“添加到主屏幕”入口；iOS Safari 展示“分享 → 添加到主屏幕”图文提示；已处于独立窗口模式（`display-mode: standalone`）时不展示。
- **安全区适配**：底部 Tab 栏、首页头图、登录页、绑定码页适配 `env(safe-area-inset-bottom/top)`，全面屏底部横条不遮挡 Tab 与按钮。
- **下拉刷新**：患者端首页、随访计划、健康宣教、我的页面支持下拉刷新重新拉取数据。
- **离线提示**：断网时页面顶部显示“当前网络不可用，已显示缓存内容”提示条，恢复后自动消失。

## Capabilities

### New Capabilities
- `patient-mobile`: 患者端 App 化移动体验（PWA 可安装、离线壳与断网提示、安全区适配、下拉刷新、安装引导与独立窗口识别）。

### Modified Capabilities
（无，患者端接口与业务口径不变。）

## Impact

- 前端：`frontend/public/` 新增 `manifest.webmanifest`、`sw.js`、`icons/*.png`；`index.html` 增加 PWA 元信息与 SW 注册；`src/pwa.js` 新增安装提示/在线状态工具；`PatientLayout.vue`、`PHome.vue`、`PPlans.vue`、`PEdu.vue`、`PMine.vue`、`PatientLogin.vue`、`PBindCode.vue` 适配安全区、下拉刷新与安装入口；`style.css` 补安全区与离线提示条样式。
- 后端：`SpaController`/`SecurityConfig` 确认 `/manifest.webmanifest`、`/sw.js`、`/icons/**` 可被匿名访问且不被 SPA 回退吞掉（`sw.js` 需带 `Service-Worker-Allowed` 或直接位于根路径）。
- 验收：新增 `e2e/module-13-patient-pwa.mjs`（manifest/图标/sw 可达性、元信息、SW 注册与离线回落、下拉刷新、安全区样式、安装入口在 standalone 下隐藏）。
