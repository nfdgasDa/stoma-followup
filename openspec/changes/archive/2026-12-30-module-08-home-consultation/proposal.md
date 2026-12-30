# Proposal

## Why

居家咨询是患者出院后最常用的入口：AI 自助问答解决常见护理问题并拦截急症，人工工单保证 AI 无法回答时有医护兜底。随访执行与宣教完成后交付咨询模块，才能闭环“居家问题—答复/转人工—工单回复”。

## What Changes

- 落地 AI 知识库维护（仅已发布知识参与检索、不少于 10 篇）、提示词与急症词配置（保存即生效并记日志）。
- 落地患者自助问答：急症词优先拦截、无依据提示转人工、Mock/通义千问生成答复并展示来源、问答记录留存。
- 落地人工工单：`pendingTickets` 以外的工单创建、数据范围过滤、急症优先排序、回复、超时判定（工作日 2 小时/24 小时，跳过周末与 2027-01-01～03）。
- 落地问答记录按类型检索（EMERGENCY / NO_BASIS / TRANSFER / NORMAL），仅科室负责人可查。

## Capabilities

### New Capabilities
（无）

### Modified Capabilities
- `home-consultation`: 明确急症拦截优先级、无依据转人工、知识发布状态与检索范围、工单时限与超时标记口径。

## Impact

- 后端：`AiController`、`AiConsultService`、`AiKnowledgeInitializer`；表 `ai_knowledge`、`ai_config`、`ai_qa_record`、`consult_ticket`。
- 前端：医护端 `AiConfig.vue`、`Tickets.vue`；患者端 `PConsult.vue`。
- 接口：`/api/ai/*`、`/api/patient/ai/ask`、`/api/patient/tickets`、`/api/tickets`。
