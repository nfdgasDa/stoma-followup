# Proposal

## Why

出院前访前评估是患者进入随访主线的入口：只有记录四个维度并确认“独立完成 1 次造口袋更换”这一硬性指标，才能得到“可出院/暂缓出院”的结论，后续手术信息与随访计划才有时点基准。

## What Changes

- 落地出院前评估记录接口（四个维度文本＋硬性指标＋出院结论＋暂缓原因与复评日期）。
- 硬性指标未达标时强制“暂缓出院”，并要求填写原因与复评日期；结论统一存为 `ELIGIBLE`/`DEFER`。
- 评估接口限定医护角色调用，患者账号调用返回 403。

## Capabilities

### New Capabilities
（无）

### Modified Capabilities
- `pre-discharge-assessment`: 补充评估接口的校验顺序、结论取值与角色限制的验收口径。

## Impact

- 后端：`AssessmentController`、`Assessment`、`AssessmentRepo`；表 `fu_assessment`。
- 前端：医护端 `Patients.vue` 中的出院前评估抽屉。
- 接口：`POST/GET /api/patients/{pid}/assessments`。
