# patient-mobile Specification

## Purpose

定义患者端作为移动端 App 的体验要求：可安装到主屏幕（PWA Manifest 与图标）、Service Worker 离线外壳与断网提示、全面屏安全区适配、列表页下拉刷新，以及安装引导与独立窗口模式识别。

## Requirements

### Requirement: FR-PMOB-01 患者端可安装为桌面应用（PWA）

患者端 SHALL 提供有效的 Web App Manifest（`/manifest.webmanifest`）与 192×192、512×512、180×180（apple-touch-icon）图标，使浏览器可将其“添加到主屏幕”。Manifest SHALL 声明应用名称“造口随访”、`short_name`、`start_url` 为 `/patient`、`scope` 为 `/`、`display` 为 `standalone`、`orientation` 为 `portrait`、`theme_color` 与 `background_color`，图标 SHALL 至少包含 `192x192` 与 `512x512` 两种尺寸且可匿名访问（无需登录）。`index.html` SHALL 包含 `theme-color`、`apple-mobile-web-app-capable`、`apple-mobile-web-app-status-bar-style`、`apple-mobile-web-app-title` 与 `apple-touch-icon` 元信息。

#### Scenario: Manifest 与图标可匿名访问
- **WHEN** 未登录客户端请求 `/manifest.webmanifest` 与 manifest 中声明的每个图标地址
- **THEN** 均返回 200，Manifest 为合法 JSON 且 `start_url`、`display`、`icons` 满足上述要求

#### Scenario: 页面声明 PWA 元信息
- **WHEN** 浏览器加载任意患者端页面
- **THEN** 页面头部存在 `theme-color`、`apple-mobile-web-app-capable`、`apple-touch-icon` 与指向 `/manifest.webmanifest` 的 `link rel="manifest"`

### Requirement: FR-PMOB-02 Service Worker 离线壳与断网提示

患者端 SHALL 在生产环境（`/sw.js` 可访问）注册 Service Worker，预缓存应用外壳（`/index.html` 及构建产物静态资源）；导航请求采用网络优先、网络失败时回落到缓存的 `/index.html`，静态资源（`/assets/*`、`/icons/*`）采用缓存优先并在后台更新。注册仅在安全上下文（HTTPS 或 localhost）执行，非安全上下文（如局域网 HTTP）SHALL 静默跳过且不产生控制台报错。患者端 SHALL 监听 `online`/`offline` 事件，断网时在页面顶部显示“当前网络不可用，已显示缓存内容”提示条，恢复联网后自动隐藏。

#### Scenario: 安全上下文下注册成功
- **WHEN** 患者通过 `http://localhost:8080` 打开患者端
- **THEN** `navigator.serviceWorker.ready` 在超时内完成注册，`/sw.js` 处于 activated 状态

#### Scenario: 断网后刷新仍可打开外壳
- **WHEN** 患者已正常打开患者端后断开网络并刷新页面
- **THEN** 页面仍加载出应用外壳（不出现浏览器离线错误页），并显示断网提示条

#### Scenario: 非安全上下文静默降级
- **WHEN** 患者通过局域网 HTTP 地址（非 localhost）访问患者端
- **THEN** 不注册 Service Worker，页面不抛出未捕获错误，其余功能正常

#### Scenario: 恢复联网提示消失
- **WHEN** 断网提示条显示后网络恢复
- **THEN** 提示条在 `online` 事件后自动隐藏

### Requirement: FR-PMOB-03 安全区适配

患者端 SHALL 适配全面屏设备的安全区：底部 Tab 栏 SHALL 在 `env(safe-area-inset-bottom)` 基础上增加底部内边距，页面内容底部留白 SHALL 同步加上安全区高度，避免内容被 Tab 栏或系统横条遮挡；首页头图、登录页、绑定码页顶部 SHALL 预留 `env(safe-area-inset-top)`，横屏或非全面屏设备无安全区时按 0 处理，不产生额外空白。

#### Scenario: 全面屏底部不被遮挡
- **WHEN** 患者在带底部横条的全面屏手机上打开患者端首页
- **THEN** 底部 Tab 栏高度包含 `env(safe-area-inset-bottom)`，页面内容底部留白不小于 Tab 栏高度

#### Scenario: 无安全区设备不出现多余留白
- **WHEN** 患者在安全区为 0 的设备上打开患者端
- **THEN** 底部与顶部留白等于基准值，不出现额外空白

### Requirement: FR-PMOB-04 患者端列表页下拉刷新

患者端首页（`/patient`）、随访计划（`/patient/plans`）、健康宣教（`/patient/edu`）、我的（`/patient/mine`）页面 SHALL 支持下拉刷新：下拉后重新请求该页数据，完成后收起刷新指示并给出“刷新成功”反馈；请求失败时 SHALL 收起指示并提示失败原因，不破坏已有内容。

#### Scenario: 首页下拉刷新
- **WHEN** 患者在首页向下拉动并释放
- **THEN** 页面重新请求患者信息、随访计划与最新宣教并更新展示，刷新指示收起

#### Scenario: 随访计划下拉刷新
- **WHEN** 患者在随访计划页下拉释放
- **THEN** 重新请求随访计划列表并更新状态标签与得分展示

#### Scenario: 刷新失败不白屏
- **WHEN** 患者下拉刷新时接口返回错误
- **THEN** 刷新指示收起、给出错误提示，页面保留原有列表内容

### Requirement: FR-PMOB-05 安装引导与独立窗口识别

患者端 SHALL 在浏览器触发 `beforeinstallprompt` 时记录安装事件，并在首页与“我的”页面展示“添加到主屏幕”入口；点击入口 SHALL 调用 `prompt()` 弹出系统安装确认。在 iOS Safari（无 `beforeinstallprompt`）SHALL 展示“点击分享 → 添加到主屏幕”的文字引导。当应用已以独立窗口模式运行（`display-mode: standalone` 或 `navigator.standalone` 为真）时，SHALL 隐藏安装入口；入口隐藏时页面布局不出现空白占位。

#### Scenario: 可安装时展示入口
- **WHEN** 浏览器触发 `beforeinstallprompt` 且应用未处于独立窗口模式
- **THEN** 首页或“我的”页面显示“添加到主屏幕”入口，点击后触发安装确认

#### Scenario: 已安装运行时不展示入口
- **WHEN** 患者从主屏幕图标启动应用（独立窗口模式）
- **THEN** 页面不显示“添加到主屏幕”入口

#### Scenario: iOS 展示手动引导
- **WHEN** 患者使用 iOS Safari 打开患者端且未安装
- **THEN** 展示“分享 → 添加到主屏幕”的引导文案
