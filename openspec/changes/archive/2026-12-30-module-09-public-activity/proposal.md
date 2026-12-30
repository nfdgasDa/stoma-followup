# Proposal

## Why

公益活动是科室面向造口患者的线下患教延伸：发布活动、患者在线报名、名额控制与名单导出。本模块是 10 个能力中最后一个业务模块，交付后系统功能面完整闭环。

## What Changes

- 落地活动管理：发布（标题、时间、地点、名额、简介）、编辑、下架与重新上架、自动状态（报名中 `OPEN`/已截止 `CLOSED`/已结束 `FINISHED`）。
- 落地患者端活动列表与报名：姓名手机号校验、重复报名拦截、名额满自动截止并提示“名额已满”。
- 落地医护端报名名单（手机号脱敏展示）与活动前 1 天起导出 CSV（含 BOM、手机号中间 4 位脱敏、导出记日志）。

## Capabilities

### New Capabilities
（无）

### Modified Capabilities
- `public-activity`: 明确活动创建校验、下架不可报名、名额满自动截止、导出时间窗与脱敏口径。

## Impact

- 后端：`ActivityController`、`Activity`、`ActivitySignup`；表 `act_activity`、`act_signup`。
- 前端：医护端 `Activities.vue`、患者端 `PActivities.vue`。
- 接口：`/api/activities/*`、`/api/patient/activities/*`。
