# Design

## Context

随访执行围绕 `fu_plan`（计划）→ `fu_record`（记录）→ `fu_warning`（预警）链路展开；量表与题目在 `fu_scale`、`fu_scale_question`（`options` 为 JSON 数组，含 `label`/`score`/`warning`）；工作台与统计由 `FollowupService.summary()` 与 `stats()` 提供。当前 `summary()` 未返回待回复工单数，`stats()` 未返回满意度均分，与规格 FR-DASH-01/02 存在缺口。

## Goals / Non-Goals

**Goals:**
- 评分、掌握率、预警判定口径统一在 `FollowupService.submit` 一处实现。
- 工作台返回待回复工单数；统计返回满意度均分，均按角色数据范围隔离。
- 逾期/补录/催办约束可被接口验收覆盖。

**Non-Goals:**
- 不做定时任务批量推送催办或预警提醒（页面轮询查询即可）。
- 不做满意度与随访完成率的多维交叉分析。

## Decisions

- **评分**：逐题读取请求中的 `score`，缺省为 0，超过题目满分的截断为满分；`rate = total/max`；`level` 阈值 0.8 / 0.6；`warning` 可显式传入或按 `optionIndex` 从题目 `options` 中读取。
- **预警生成**：`hitWarn || rate < 0.6` 时写入一条 `PENDING` 预警，`reason` 拼接“命中预警症状”与“总分低于阈值(掌握率 N%)”。
- **待回复工单数**：`summary()` 中 `ticketRepo.findByStatus("PENDING")`，`DOCTOR` 仅保留 `ticket.doctorId` 等于本人；`HEAD` 统计全科。
- **满意度均分**：`stats()` 遍历 `survey_push` 中 `SUBMITTED` 且患者在当前数据范围、`submittedAt` 落在 `[from, to]` 的记录，解析 `answers` 中所有数值 `score` 求均值（保留 2 位小数），无数据返回 `null`。

## Risks / Trade-offs

- `stats()` 与满意度计算均为内存遍历，数据量大时需改为 SQL 聚合；课程演示数据量可接受。
- 满意度均分为所有题目得分的总体均值，未按题目加权；与满意度汇总页的逐题均分互补。
