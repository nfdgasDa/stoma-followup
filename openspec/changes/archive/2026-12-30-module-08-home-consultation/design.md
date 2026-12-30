# Design

## Context

咨询模块由 `AiConsultService` 统一承载：配置读取/保存、知识检索（2-gram 打分）、Mock/通义千问生成、问答记录、工单创建/超时/回复。知识库通过 `AiKnowledgeInitializer` 初始化为 12 篇已发布内容；无 API Key 时走 Mock。

## Goals / Non-Goals

**Goals:**
- 急症词永远优先于知识检索与模型调用。
- 仅已发布知识参与检索，配置与急症词修改即时生效。
- 工单按工作日时限计算，列表按“急症优先、时间倒序”排序，超时在查询时自动刷新。

**Non-Goals:**
- 不做向量检索与知识库分块，采用字符 2-gram 重合打分。
- 不做 WebSocket 或短信提醒科室负责人，超时仅落库并写日志。

## Decisions

- **急症判定**：`hitEmergency` 按 `[,，\s]+` 切词后做 `contains` 匹配，命中即返回固定话术并 `needHuman=true`，不调用模型。
- **Mock 策略**：`mockEnabled=true` 或 `apiKey` 为空时，`generate()` 直接返回基于命中知识标题的预置答复，并标记 `mock=true`。
- **工单时限**：`addBusinessHours(from, hours)` 逐小时推进，仅在周一至周五、非 2027-01-01～03、8:00–18:00 计数。
- **超时刷新**：不设定时任务，`GET /api/tickets` 与 `summary()` 前执行 `refreshTimeouts()`，把过期的 `PENDING` 工单置 `TIMEOUT`。
- **类型检索**：`qa-records` 的 `type` 过滤在内存中完成，四类互斥。

## Risks / Trade-offs

- 逐小时推进计算时限在超长时限时性能一般，但 24 小时内开销可忽略。
- 2027 年元旦假期写死在代码中，后续年份需改为节假日表。
- 2-gram 检索可能命中泛化词（如“造口”），当前实现以命中数量排序并可接受。
