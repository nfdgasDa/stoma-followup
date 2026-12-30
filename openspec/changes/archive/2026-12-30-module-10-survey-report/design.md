# Design

## Context

`SurveyReportService` 承载问卷题目（5 单选+1 建议）、推送/提醒/提交、汇总与报告；问卷数据结构为 `survey_question`、`survey_option`，推送记录为 `survey_push`（`answers` 存 JSON）。报告读取 `fu_plan`、`fu_record`、`warning`、`survey_push` 聚合，并带固定免责声明 `DISCLAIMER`。

## Goals / Non-Goals

**Goals:**
- 问卷结构固定为 5+1，题目整体保存、旧选项清理后重建。
- 推送前置条件（D180 完成）与提交约束（本人、5 题必答、提交后不可改）严格可测。
- 报告数据按患者数据范围隔离，始终带免责声明。

**Non-Goals:**
- 不做问卷统计图表导出（页面展示足够）。
- 不做满意度与临床结果的相关性分析。

## Decisions

- **题目保存**：整体覆盖保存（删除旧题与选项再按序重建），校验不通过直接抛出业务异常，不产生半成品数据。
- **推送/提醒**：`push()` 以 D180 计划状态是否 `DONE` 为唯一时点条件；`remind()` 以 `reminded` 布尔位保证仅 1 次。
- **提交校验**：按题目遍历，单选题必须有有效 `optionId` 且属于该题；建议题为可选文本；`answers` 以 JSON 存库并记录得分。
- **汇总**：内存遍历 `SUBMITTED` 问卷，逐题统计平均分与分布，建议题汇总非空文本。
- **报告权限**：医护通过 `checkScope(patient)`，患者通过本人账号解析 `patientId`。

## Risks / Trade-offs

- 题目整体覆盖会导致旧题目 ID 变更，历史已提交问卷的 `answers` 以题目标题/选项文本存储，仍可读但不再能与新题 ID 关联；本期不做问卷版本管理。
- 汇总与报告为内存聚合，数据量大时需改为 SQL 统计。
