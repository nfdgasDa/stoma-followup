# Design

## 断点与布局

- 断点：`768px`。`StaffLayout.vue` 用 `window.matchMedia('(max-width: 768px)')` 维护 `isMobile`，监听 `change` 事件，避免 resize 抖动。
- 桌面（>768px）：维持 `el-aside`（206px）+ `el-header` + `el-main`。
- 移动（≤768px）：不渲染 `el-aside`；`el-header` 左侧放汉堡按钮，点击打开 `el-drawer direction="ltr" size="220px"`，抽屉内复用同一份菜单数据；路由变化后自动关闭抽屉。
- 菜单项抽成数组 `menus`（path、label、headOnly），桌面与抽屉各渲染一次，避免两处维护。

## 扫码实现

- 依赖 `html5-qrcode`（二维码专用 `Html5Qrcode` 类，体积小于全量 `Html5QrcodeScanner`，无内置 UI 便于自定义移动端样式）。
- 点击“扫一扫”：
  1. 前置检测：`window.isSecureContext` 为 false 或 `navigator.mediaDevices?.getUserMedia` 不存在 → 直接展示降级提示（不打开扫码层）。
  2. 打开全屏扫码层（`position: fixed; inset: 0` 黑色背景），`v-if` 渲染 `#scan-reader` 后 `await nextTick()` 再 `new Html5Qrcode('scan-reader')`，`start({ facingMode: 'environment' }, { fps: 10, qrbox: 能看到 60% 短边 }, onSuccess, onError)`。
  3. `onSuccess(text)`：`extractCode(text)` 提取 `[?&]code=(\d{6})` 或独立 6 位数字。命中则停止扫码、写入 `manualCode`、调用 `loadPreview(code)` 并清掉地址栏 `code`；未命中则提示“未识别到有效绑定码”并继续扫码。
  4. `stopScan()`：`scanner.stop()` 后 `scanner.clear()`，置空 `scanning`；`onBeforeUnmount` 同样清理，防止路由离开后摄像头未释放。
  5. `start` 失败（无摄像头、拒绝授权、非 HTTPS 被浏览器拦截）：捕获异常，关闭扫码层，`error` 写入“无法打开摄像头（原因），请用系统相机扫码或手动输入 6 位码”。
- 降级提示不阻塞页面：错误条展示在扫码按钮与手动输入之间，手动输入始终可用。

## 预览与确认

- 将 `el-descriptions` 替换为自定义信息行（label 左、值右，值加粗），在 390px 宽度下单列可读；桌面卡片 `max-width: 480px` 居中。
- “确认绑定”为通栏主按钮（高 46px），成功页展示患者姓名、登录账号与初始密码，并提供“查看患者档案”“继续绑定下一位”。
- `resetAll()` 通过 `router.replace({ path: '/staff/bind' })` 清除 `query.code`，`loadPreview(code)` 接受显式参数，不再依赖 `route.query.code`。

## 全局窄屏样式

`style.css` 增加 `@media (max-width: 768px)`：

- 页面容器 `.page` 内边距降为 12px；`.page-title` 字号 16px。
- 弹窗：`.el-dialog { width: 94vw !important; margin-top: 3vh !important; }`；`.el-message-box { width: 90vw !important; }`；`el-drawer.rtl { width: 94vw !important; }`（`ltr` 为菜单抽屉，不受影响，宽度由 size=220px 控制）。
- 表单：窄屏下 `.el-form-item` 纵向排列（`flex-direction: column; align-items: stretch`），标签宽度取消固定值、左对齐，`el-form-item__content` 取消 `margin-left`，使长标签（如“复评日期”）不再挤压输入框。
- 日期区间选择器 `.el-date-editor--daterange` 与表单内 `.el-date-editor` 设 `max-width: 100%`，避免撑破容器。
- 表格：外层容器不设横向滚动，由 `el-table` 自身滚动条承担；`el-table` 的 `width: 100%` 在窄容器下生效，需确保父级 `.card` / `el-tab-pane` 不设 `overflow: hidden` 以外的固定宽度。

## 页面级窄屏修正

- `Dashboard.vue`：`.stat-grid` 6 列 → 2 列（≤768px）；`.kpi-row` 7 列 → 2 列；“随访完成情况”标题行允许换行，日期选择器占满一行。
- `ReportView.vue`：`.kpi-row` 3 列 → 2 列。
- `Patients.vue`：`.grid2` 双列 → 单列。
- `StaffLogin.vue`：`.login-box` 由固定 380px 改为 `width: min(380px, calc(100% - 32px))`。
- `StaffLayout.vue`：顶部栏加“扫码绑定”按钮；移动端 header 高度 48px，按钮保留“扫码”“退出”，隐藏“修改密码”文字改图标或收入菜单？——保持“修改密码”“退出”两个文字按钮并缩小内边距即可。

## 验收

- `e2e/module-12-staff-mobile.mjs`（puppeteer-core，390×844 移动视口 + 1440×900 桌面视口）：
  - 移动端登录后逐页打开 10 个医护页面，断言 `scrollWidth <= innerWidth + 1`；断言不渲染固定侧边栏、汉堡按钮存在、抽屉可开合并跳转。
  - 移动端打开患者详情抽屉断言宽度不超过视口；打开新建患者弹窗断言宽度不超过视口。
  - `/staff/bind` 断言“扫一扫患者二维码”按钮与 6 位码输入存在；在非安全上下文模拟（覆盖 `window.isSecureContext=false` 后点击）断言显示降级提示且手动输入仍可查询出预览（使用已存在且未绑定的绑定码夹具，或仅断言错误提示）。
  - 桌面视口断言侧边栏存在且汉堡按钮不存在。
