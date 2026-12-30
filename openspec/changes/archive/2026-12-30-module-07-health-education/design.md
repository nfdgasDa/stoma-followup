# Design

## Context

宣教模块由三部分组成：`edu_article`（文章，状态 `DRAFT`/`PUBLISHED`/`OFFLINE`，`pinned` 布尔）、`edu_read`（患者已读，`articleId + patientId` 唯一）、`edu_discharge`（出院宣教记录，`retellResult` 为 `MASTERED`/`RETEACH`，`recheckDone`）。管理接口仅科室负责人可调用，患者端接口按登录患者解析 `patientId`。

## Goals / Non-Goals

**Goals:**
- 文章状态流转清晰，患者端只见已发布内容。
- 全局最多 1 篇置顶。
- 需再宣教必须给出复评计划与日期，待办可闭环。

**Non-Goals:**
- 不做富文本编辑器与图片上传，正文为纯文本/HTML 字符串。
- 不统计文章阅读量排行与推送消息。

## Decisions

- **排序**：患者列表 `findByStatusOrderByPinnedDescPublishedAtDesc("PUBLISHED")`，置顶优先再按发布时间倒序；发布时间在 `publish()` 时写入。
- **置顶唯一**：`pin()` 先取 `findByPinnedTrue()` 将其余文章 `pinned=false`，再置顶目标；仅 `PUBLISHED` 可置顶；下架时自动取消置顶。
- **已读幂等**：`patientDetail()` 先查 `edu_read`，不存在才插入；已有记录直接返回文章，不改写已读时间。
- **出院宣教**：`retellResult` 接受中英文（`需再宣教`/`RETEACH`），统一存英文枚举；`RETEACH` 必须有 `recheckPlan` 与 `recheckDate`，`recheckDone=false`，完成后置 `true`。
- **角色边界**：`addDischarge` 增加医护角色守卫，患者调用返回 403。

## Risks / Trade-offs

- 置顶开关在 `edu_article.pinned` 上，全局唯一由应用层保证（未加数据库唯一约束）；并发置顶存在极小概率双置顶，课程场景可接受。
- 删除文章不级联清理 `edu_read`；因文章 id 自增不会复用，无脏读风险。
