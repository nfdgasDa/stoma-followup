# Proposal

## Why

患者档案与绑定关系是所有随访数据（计划、记录、量表、预警）的归属基础；在平台管理之后、其余业务模块之前交付患者绑定模块，才能保证后续每个患者的数据都挂到唯一的主管医护名下。

## What Changes

- 落地患者建档（姓名/性别/年龄/手机号/住院号，住院号科室内唯一、手机号格式校验）。
- 落地绑定码生成（6 位数字码＋二维码内容、24 小时有效、一次一用）与患者端绑定。
- 落地绑定码失效（1001）与已绑定（1002）业务子码口径，重复扫码返回 1002。
- 落地医护端发起的改绑（必填原因、原绑定置已解绑并保留历史）。
- 收紧患者端权限：建档、生成绑定码、改绑、保存手术信息、生成计划仅医护可调用；患者端仅可查看本人档案。

## Capabilities

### New Capabilities
（无）

### Modified Capabilities
- `patient-bind`: 明确绑定校验顺序（已绑定患者重复扫码返回 1002，已使用/过期/不存在返回 1001）与“仅医护端可发起绑定码、改绑”的权限边界。

## Impact

- 后端：`PatientController`、`PatientPortalController`、`PatientService`。
- 数据表：`pat_patient`、`pat_bind_code`、`pat_binding`。
- 前端：医护端 `Patients.vue`、患者端 `PatientLogin.vue`（绑定码入口）。
- 接口：`/api/patients/*`、`/api/patient/bind`、`/api/patient/me`。
