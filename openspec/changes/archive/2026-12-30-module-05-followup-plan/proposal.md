# Proposal

## Why

随访计划是“出院日 D0＋固定五时点”主线的骨架，后续随访执行、预警、宣教与问卷都挂在计划记录上；在手术信息之后交付计划模块，才能让每个患者按 D0/D7/D30/D90/D180 进入待随访队列。

## What Changes

- 落地按出院日生成 5 条计划（D0/D7/D30/D90/D180，默认门诊/网络/电话/电话/电话）与默认量表绑定。
- 落地生成幂等（重复点击提示“已生成随访计划，无需重复生成”）与出院日期为空时的拒绝提示。
- 落地计划调整：计划日前可改计划日、原因必填、可改方式与量表、原计划日保留。
- 落地待随访分组（今日到期、即将到期、已逾期、失访风险、已完成）、到期前 1 天与当天未读标记及打开详情记录已读时间。

## Capabilities

### New Capabilities
（无）

### Modified Capabilities
- `followup-plan`: 明确生成幂等、调整校验（原因必填、已完成不可调整、保留原计划日）与分组/未读已读口径。

## Impact

- 后端：`PatientService.generatePlans`、`FollowupController.adjust`、`FollowupService.todo/detail`、`FollowupService.plan`；表 `fu_plan`。
- 前端：医护端 `Followups.vue`、患者端 `PPlans.vue`。
- 接口：`POST /api/patients/{id}/plans/generate`、`PUT /api/followups/{planId}/adjust`、`GET /api/followups/todo`、`GET /api/followups/{planId}`。
