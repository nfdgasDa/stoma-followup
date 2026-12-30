# Proposal

## Why

满意度问卷与个人康复报告是随访闭环的收尾：D180 完成后回收满意度、汇总评价，并把 5 次随访的完成率、量表得分与预警汇总成患者可读的康复报告。作为最后一个模块交付后，10 个能力全部落地并完成 OpenSpec 归档。

## What Changes

- 落地满意度问卷题目管理（5 道单选 + 1 条建议）与题目/选项整体保存。
- 落地问卷推送（仅 D180 完成后可推送，不可重复推送/已提交不可再推）、提醒 1 次、患者提交后不可修改。
- 落地评价汇总（按题目展示平均分与选项分布、建议清单、提交份数，支持时间范围）。
- 落地个人康复报告：汇总随访完成、量表趋势、预警与满意度，含免责声明；仅患者本人与有数据范围的医护可查看。

## Capabilities

### New Capabilities
（无）

### Modified Capabilities
- `survey-report`: 明确问卷题目保存校验、推送前置条件、提醒/提交限制、汇总结构与报告数据范围与免责声明。

## Impact

- 后端：`SurveyController`、`ReportController`、`SurveyReportService`；表 `fu_scale`（问卷复用 `fu_scale_question`/`fu_scale_option` 结构由 `SurveyQuestion`/`SurveyOption` 承载）、`fu_scale` 同名独立表 `survey_*`、`fu_scale` 外键、`survey_push`。
- 前端：医护端 `Survey.vue`、`ReportView.vue`；患者端 `PSurvey.vue`、`PReport.vue`。
- 接口：`/api/survey/*`、`/api/patient/survey*`、`/api/reports/patient/{pid}`、`/api/patient/reports`。
