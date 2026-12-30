# Design

## Context

`fu_plan` 每个患者最多 5 条（D0/D7/D30/D90/D180），由 `PatientService.generatePlans` 依据 `med_surgery_info.discharge_date` 生成；待随访列表与详情由 `FollowupController` + `FollowupService` 提供；`refreshOverdue()` 在查询时按当前日期把超期未完成计划改为 `OVERDUE` 或 `RISK`。

## Goals / Non-Goals

**Goals:**
- 计划生成幂等、时点日期可预测（出院日 +0/7/30/90/180）。
- 调整留痕：新计划日、原因、原计划日同时可查。
- 待随访分组稳定，到达当天/前一天未读可见，打开即已读。

**Non-Goals:**
- 不按病种配置不同时点（固定五时点）。
- 不接短信/微信模板消息，不做移动端推送。
- 不做计划删除，只做调整与完成。

## Decisions

- **幂等策略**：生成前检查 `planRepo.findByPatientIdOrderByPlanDateAsc(patientId)` 是否为空，非空直接拒绝；不采用“存在则跳过缺失时点”的补差策略。
- **分组计算**：`todo()` 先调用 `refreshOverdue()` 刷新逾期状态，再按 `planDate` 相对今天计算 `TODAY/TOMORROW/UPCOMING`，状态 `OVERDUE/RISK/DONE` 优先。`unread` 定义为非 `DONE` 且非 `UPCOMING` 且 `readAt` 为空。
- **已读时机**：在 `detail()` 中首次读取即写 `readAt`，与“打开详情记录已读时间”一致。
- **调整权限与边界**：调整接口按 `checkScope` 校验数据范围；已完成计划拒绝调整；原计划日只在生成时写入一次，调整不覆盖。

## Risks / Trade-offs

- 失访风险用“逾期天数 ≥ 7”在后端实时计算，页面未单独跑定时任务；与“次日自动置逾期”的验收口径一致。
- 提前生成计划（医护人员在出院前录入出院日期）时，D0 计划可能在到期前就已存在并在待随访列表可见（归入 `UPCOMING`）。
