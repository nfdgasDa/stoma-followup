# Proposal

## Why

原流程由医护生成绑定码、患者自行回去扫码输入，患者离院后容易忘记或放弃绑定，导致随访关系断链（相当于患者“跑了”没留下联系）。改为患者在院内出示绑定码、医生当面扫码确认，一次扫码即完成“患者—医生”一对一绑定，绑定在院内当场闭环。

## What Changes

- 绑定码改由患者在患者端生成：患者凭手机号 + 住院号核验本人档案后生成一次性 6 位码与二维码链接（24 小时有效，同一患者生成新码后旧码立即失效）。
- 医生/护士用手机扫码（或医护端输入 6 位码）打开医护端绑定确认页，登录后先预览患者信息，再点击“确认绑定”完成绑定；绑定关系的一对一主管医生即扫码确认的医护。
- 移除医护端“生成绑定码”与患者端“自助输入绑定码”旧入口与接口。
- 绑定校验口径保持：已绑定返回 1002“已绑定，无需重复绑定”；绑定码不存在/已使用/已过期返回 1001“绑定码已失效，请患者在患者端重新生成”。
- 患者端生成绑定码页轮询绑定结果，成功后提示可用手机号与初始密码 123456 登录。
- 新增公开接口 `/api/patient/bind-code`、`/api/patient/bind-status`；新增医护接口 `/api/bind/preview`、`/api/bind/confirm`（患者 token 调用返回 403）。

## Capabilities

### New Capabilities
（无）

### Modified Capabilities
- `patient-bind`: 绑定码生成主体由医护改为患者、绑定确认主体改为扫码医护；校验与错误子码口径、权限边界同步调整。

## Impact

- 后端：`PatientService`、`PatientPortalController`、`PatientController`、新增 `BindController`、`SecurityConfig`、`application.yml`（`app.base-url`）。
- 前端：患者端新增 `PBindCode.vue`、患者登录页文案与入口；医护端新增 `BindConfirm.vue`、`StaffLayout.vue` 菜单、`StaffLogin.vue` 登录后回跳、`Patients.vue` 移除生成绑定码按钮。
- 接口：移除 `/api/patients/{id}/bind-code`、`/api/patient/bind`；新增 `/api/patient/bind-code`、`/api/patient/bind-status`、`/api/bind/preview`、`/api/bind/confirm`。
- 验收：更新 `e2e/module-02-patient-bind.mjs`、`module-06`、`module-10` 的绑定夹具，补充模块十一验收脚本。
- 数据表不变：`pat_patient`、`pat_bind_code`、`pat_binding`。
