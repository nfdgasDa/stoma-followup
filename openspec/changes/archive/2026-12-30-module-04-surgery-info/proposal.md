# Proposal

## Why

手术与造口信息是随访计划的时点基准（出院日期 D0）和随访内容依据（造口类型、术式、并发症）；在患者建档之后、随访计划之前交付本模块，才能保证 D0、D7、D30、D90、D180 五个时点可被正确计算。

## What Changes

- 落地手术与造口信息录入/更新接口（按患者一对一存储，重复保存为覆盖更新）。
- 强制校验住院号、手术日期、出院日期、造口类型四项必填，缺失时返回明确提示。
- 患者详情与手术信息接口返回结构化手术信息，支持按住院号检索患者后查看。

## Capabilities

### New Capabilities
（无）

### Modified Capabilities
- `surgery-info`: 明确必填校验提示口径、同一患者重复保存为覆盖更新、手术信息仅医护可写。

## Impact

- 后端：`PatientController`（`/api/patients/{id}/surgery`）、`PatientService.saveSurgery`；表 `med_surgery_info`。
- 前端：医护端 `Patients.vue` 手术信息表单。
- 接口：`PUT/GET /api/patients/{id}/surgery`、`GET /api/patients?keyword=`。
