# Design

## Context

活动数据落 `act_activity`（`status`、`listed`、`quota`、`startTime` 等）与 `act_signup`（活动+患者维度报名）。管理接口 `requireHead()`，名单与导出 `requireStaff()`，患者端通过当前登录账号解析患者档案。

## Goals / Non-Goals

**Goals:**
- 名额控制准确：最后一名报名后自动截止，超额报名被拒绝。
- 下架活动对患者完全不可见、不可报名。
- 导出仅限活动前 1 天内且手机号脱敏。

**Non-Goals:**
- 不做活动签到与核销（线下环节，不在系统范围）。
- 不做报名审核与候补队列。

## Decisions

- **状态计算**：`refreshStatus()` 在读取时实时刷新：开始时间已过置 `FINISHED`；名额满置 `CLOSED`；仍可报名为 `OPEN`。
- **名额并发**：报名前统计 `countByActivityId(id)`，达到 `quota` 时置 `CLOSED` 并拒绝；并发下可能出现临界超额，课程场景以单线程验收为准。
- **脱敏**：`mask(phone)` 保留前 3 位与后 4 位，中间 4 位替换为 `****`；名单接口只返回脱敏字段。
- **导出**：`GET /api/activities/{id}/export` 返回 `{filename, content, count}`，`content` 以 `\uFEFF` 开头便于 Excel 正确识别中文，导出成功写 `EXPORT` 日志。

## Risks / Trade-offs

- 导出结果在 JSON 中返回 CSV 文本而非文件流，前端自行触发下载；避免鉴权头在浏览器下载时丢失。
- 活动列表按开始时间倒序，未做分页。
