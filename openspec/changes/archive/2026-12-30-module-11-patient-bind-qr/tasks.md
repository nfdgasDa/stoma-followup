# Tasks

## 1. 规格与接口
- [x] 1.1 更新 `patient-bind` delta spec（FR-BIND-02/03/04），校验 `openspec validate module-11-patient-bind-qr --strict`
- [x] 1.2 `PatientService` 改造：新增患者端生成绑定码、绑定状态查询、医护预览、医护确认绑定；移除旧 `generateBindCode` / `patientBind`
- [x] 1.3 新增 `BindController`（`/api/bind/preview`、`/api/bind/confirm`），`PatientPortalController` 增加公开绑定接口、移除旧绑定接口，`PatientController` 移除生成绑定码接口
- [x] 1.4 `SecurityConfig` 放行新公开接口；`application.yml` 增加 `app.base-url`

## 2. 前端
- [x] 2.1 患者端 `PBindCode.vue`（表单、二维码、倒计时、轮询、成功/失效状态）与路由、登录页入口
- [x] 2.2 医护端 `BindConfirm.vue`（扫码落地/手动输入、预览、确认绑定）与路由、菜单、登录后回跳
- [x] 2.3 `Patients.vue` 移除生成绑定码按钮与旧接口调用
- [x] 2.4 安装 `qrcode` 依赖并重新构建前端、同步静态资源到后端

## 3. 验收
- [x] 3.1 更新 `e2e/module-02-patient-bind.mjs` 为“患者生成码 → 医护扫码确认”流程
- [x] 3.2 更新 `module-06`、`module-10` 绑定夹具为新流程
- [x] 3.3 新增 `e2e/module-11-patient-bind-qr.mjs` 覆盖新界面接口与一对一生效、旧码失效、权限守卫
- [x] 3.4 重启服务，运行 `npm run verify` 与 `npm run verify:ui`，全部通过后归档变更
