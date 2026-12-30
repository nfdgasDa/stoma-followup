# Proposal

## Why

随访执行是系统的核心业务闭环：把计划变成可填写、可评分、可预警、可统计的随访记录。计划生成与提醒就绪后，需要交付执行、量表评分、预警处置、工作台与完成率统计，才能支撑医护日常随访工作。

## What Changes

- 落地随访提交（医护代填电话/门诊随访、患者自填网络随访）、量表逐题评分、掌握率与良好/一般/需强化判定。
- 落地预警生成（命中预警症状或掌握率 <60%）与处置（填写处置结果、记录处置人与时间）。
- 落地催办（网络随访仅 1 次）、逾期与失访风险判定、逾期补录须填原因并标记补录。
- 工作台汇总补齐“待回复工单”数量；完成率统计补齐“满意度均分”指标。
- 医护端工作台页面展示待回复工单卡片与满意度均分 KPI。

## Capabilities

### New Capabilities
（无）

### Modified Capabilities
- `followup-execution`: 明确提交评分与预警阈值、催办与补录规则、工作台待回复工单口径、统计满意度均分口径。

## Impact

- 后端：`FollowupService`、`FollowupController`、`PatientFollowupController`；表 `fu_plan`、`fu_record`、`fu_warning`、`consult_ticket`、`survey_push`。
- 前端：医护端 `Dashboard.vue`、`Followups.vue`、`Warnings.vue`、`Scales.vue`；患者端 `PPlans.vue`、`PPlanDetail.vue`。
- 接口：`/api/followups/*`、`/api/patient/plans/*`、`/api/warnings/*`、`/api/dashboard/*`、`/api/scales/*`。
