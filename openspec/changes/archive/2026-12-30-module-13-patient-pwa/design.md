# Design

## PWA 资源与路由

- 新增 `frontend/public/`（Vite 原样拷贝到 `dist/` 根）：
  - `manifest.webmanifest`：`name: 造口随访`、`short_name: 造口随访`、`start_url: /patient`、`scope: /`、`display: standalone`、`orientation: portrait`、`theme_color: #2f9e79`、`background_color: #f5f7fa`、图标 192/512（`purpose: any maskable`）。
  - `icons/icon-192.png`、`icons/icon-512.png`、`icons/apple-touch-icon.png`（180×180）：绿色圆角底 + 白色“造”字，用无头 Chrome 渲染 SVG 后截图（透明背景）生成。
  - `sw.js`：根路径 Service Worker。
- `index.html`：补 `viewport-fit=cover`（使 `env(safe-area-inset-*)` 生效）、`theme-color`、`apple-mobile-web-app-capable`、`apple-mobile-web-app-status-bar-style=default`、`apple-mobile-web-app-title`、`apple-touch-icon`、`link rel="manifest"`。
- 后端 `SecurityConfig` 放行 `/manifest.webmanifest`、`/sw.js`、`/icons/**`；`SpaController` 不拦截这些路径（静态资源优先）。

## Service Worker 策略

- `CACHE = 'stoma-shell-v1'`；`install` 预缓存 `['/index.html', '/manifest.webmanifest', '/icons/icon-192.png', '/icons/icon-512.png']`，`skipWaiting()`。
- `activate` 清理旧版本缓存并 `clients.claim()`。
- `fetch` 只处理同源 GET：
  - `request.mode === 'navigate'`（或路径不以 `/api/` 开头且无扩展名）：网络优先，成功则回填缓存 `/index.html`，失败回退 `caches.match('/index.html')`。
  - `/api/` 请求：直接放行（不缓存）。
  - 其他静态资源（`/assets/`、`/icons/` 等）：缓存优先，命中即返回，未命中网络请求成功后写入缓存。
- 注册（`src/pwa.js` 的 `registerServiceWorker()`）：仅当 `'serviceWorker' in navigator` 且 `isSecureContext`（HTTPS 或 localhost）时 `navigator.serviceWorker.register('/sw.js')`，失败静默 `catch`，保证局域网 HTTP 下不报错。

## 安装引导与在线状态

- `src/pwa.js` 导出响应式状态 `pwa = reactive({ canInstall, isStandalone, isIOS, offline, installed })` 与 `initPwa()`、`promptInstall()`：
  - `beforeinstallprompt`：`preventDefault()` 后保存事件，`canInstall = true`；`appinstalled` 后置 false。
  - `isStandalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true`。
  - `isIOS = /iphone|ipad|ipod/i.test(ua) && !window.MSStream`。
  - `online`/`offline` 事件更新 `offline`；`initPwa()` 在 `main.js` 启动时调用一次。
- 首页与“我的”页：`canInstall` 时显示“添加到主屏幕”卡片/单元格，点击调用 `promptInstall()`；iOS 且非独立模式时显示“点击分享 → 添加到主屏幕”提示；独立模式隐藏入口且不占位。
- `PatientLayout.vue` 顶部固定一条断网提示（`pwa.offline` 时显示，`position: sticky` 或 `fixed` 于内容上方）。

## 安全区

- `PatientLayout.vue`：`.p-body { padding-top: env(safe-area-inset-top); padding-bottom: calc(62px + env(safe-area-inset-bottom)); }`；`.p-tabbar { padding-bottom: env(safe-area-inset-bottom); height: auto; }`（Vant tabbar 默认 50px，叠加安全区）。
- 顶层页面（不在 PatientLayout 内）：`PatientLogin.vue` 的 `.pl-hero` 顶部 `padding-top: calc(44px + env(safe-area-inset-top))`；`PBindCode.vue` 的 `.bc-wrap` 顶部 `padding-top: env(safe-area-inset-top)`。
- 安全区为 0 时与现有效果一致，不新增空白。

## 下拉刷新

- 使用 Vant `van-pull-refresh`，包裹首页、随访计划、健康宣教、我的四个页面根节点；每页把 `onMounted` 的加载逻辑抽成 `load()`，`onRefresh` 中 `await load()` 后 `refreshing = false` 并 `showToast('刷新成功')`，失败 `showToast(e.message)` 且保留原数据。
- 首页内容较长时 `.home` 作为刷新容器需 `min-height: 100%`，避免内容不足时无法下拉。

## 验收

`e2e/module-13-patient-pwa.mjs`（puppeteer-core，390×844 移动视口）：

1. 匿名请求 `/manifest.webmanifest`、`/icons/icon-192.png`、`/icons/icon-512.png`、`/icons/apple-touch-icon.png`、`/sw.js` 均 200；manifest JSON 字段与图标尺寸校验。
2. 患者登录后首页 `link[rel=manifest]`、`meta[name=theme-color]`、`apple-mobile-web-app-capable`、`apple-touch-icon` 存在。
3. `navigator.serviceWorker.ready` 注册成功且 `controller` 可用；缓存列表包含 `/index.html`。
4. 断网（`page.setOfflineMode(true)`）后重载仍渲染应用外壳并出现断网提示条；恢复在线后提示条消失。
5. 模拟 `beforeinstallprompt` 后首页/“我的”出现“添加到主屏幕”入口，点击触发 `prompt()`；模拟 `display-mode: standalone` 时入口不显示。
6. 首页、随访计划、健康宣教、我的页面存在 `.van-pull-refresh` 容器，下拉手势后重新请求并出现刷新反馈。
7. 安全区：`getComputedStyle(tabbar).paddingBottom` 与 `body` 底部留白包含 `env(safe-area-inset-bottom)` 的计算（无安全区环境为 0，仅校验样式规则存在：读取 `document.styleSheets` 中含 `safe-area-inset` 的规则）。
