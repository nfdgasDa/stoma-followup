# Tasks

## 1. 实现

- [x] 1.1 随访提交与评分：医护代填、患者自填、重复提交拦截、补录原因校验
- [x] 1.2 评分判定与预警生成、预警处置接口
- [x] 1.3 网络随访催办 1 次限制
- [x] 1.4 工作台汇总增加 `pendingTickets`（按角色数据范围）
- [x] 1.5 完成率统计增加 `satisfactionAvg` / `satisfactionCount`
- [x] 1.6 医护端工作台展示待回复工单卡片与满意度均分 KPI

## 2. 验证

- [x] 2.1 前端 `npm run build` 并同步静态资源，后端重新打包重启
- [x] 2.2 运行 `node e2e/module-06-followup-execution.mjs` 全部通过
- [x] 2.3 `openspec validate module-06-followup-execution --strict` 通过并归档
