# Design

## 流程

1. 医护在患者建档（姓名/手机号/住院号），患者档案 `doctorId` 初始为建档医生。
2. 患者在患者端 `/patient/bind-code` 输入手机号 + 住院号 → `POST /api/patient/bind-code`（公开）。
3. 服务端按 `phone + inpatientNo` 匹配未绑定档案，作废该患者此前未使用的码，生成 6 位码（24h 有效），返回 `code / expireAt / qrContent`；`qrContent = {app.base-url}/staff/bind?code={code}`。
4. 患者端页面展示 6 位码、由 `qrcode` 库生成的二维码图片与有效期，每 2 秒轮询 `GET /api/patient/bind-status?code=xxx`。
5. 医生手机扫码打开 `/staff/bind?code=xxx`：未登录跳 `/staff/login?redirect=...`，登录后回跳；页面调 `GET /api/bind/preview?code=xxx` 展示患者信息（姓名、性别/年龄、住院号、脱敏手机号、有效期）。
6. 医护点击“确认绑定” → `POST /api/bind/confirm {code}`：校验通过后创建/复用患者登录账号（手机号，初始密码 123456），将患者 `doctorId` 更新为扫码医护、建立唯一生效绑定（`doctorId` = 扫码医护），绑定码置已使用并记录扫码人。
7. 患者端轮询到 `bound=true` 显示绑定成功，引导前往登录（手机号 + 123456）。

## 接口

| 接口 | 权限 | 说明 |
|---|---|---|
| `POST /api/patient/bind-code` | 公开 | 入参 `phone, inpatientNo`；返回 `code, expireAt, qrContent` |
| `GET /api/patient/bind-status?code=` | 公开 | 返回 `valid`（码仍可用）、`bound`（患者是否已绑定） |
| `GET /api/bind/preview?code=` | 医护 | 预览患者信息；码失效 1001、已绑定 1002 |
| `POST /api/bind/confirm` | 医护 | 入参 `code`；确认绑定并返回 `patientId, patientName, userId, username, doctorId` |
| 旧 `POST /api/patients/{id}/bind-code`、`POST /api/patient/bind` | — | 移除 |

## 校验顺序

`requireUsableCode(code)`：码不存在 → 1001；码对应患者已有 ACTIVE 绑定 → 1002；码已使用或过期 → 1001。保证“已绑定患者再提交任意码优先返回 1002”，与 FR-BIND-03 一致。

## 数据与日志

- 沿用 `pat_bind_code`（`used`、`usedByUserId` 记录扫码医护 ID）、`pat_binding`、`pat_patient.userId/doctorId`。
- 生成码记 `BIND_CODE` 日志；确认绑定记 `BIND` 日志，目标为患者姓名。
- `app.base-url` 默认 `http://localhost:8080`，可用环境变量 `APP_BASE_URL` 覆盖为局域网/域名地址，便于手机扫码访问。

## 前端

- 新增患者端 `PBindCode.vue`（公开路由 `/patient/bind-code`）：未生成时表单；生成后二维码+数字码+倒计时+轮询；成功/失效状态切换。
- 新增医护端 `BindConfirm.vue`（独立路由 `/staff/bind`，需登录、登录后回跳）：带参自动预览，无参可手动输入 6 位码；展示患者卡片与确认按钮。
- `StaffLayout.vue` 菜单新增“扫码绑定”；`Patients.vue` 移除生成绑定码按钮并提示到“扫码绑定”页确认；`PatientLogin.vue` 增加“生成绑定码”按钮。
- 患者端与医护端均用 `qrcode` 库把链接渲染为二维码图片。
