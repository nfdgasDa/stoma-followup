# Proposal

## Why

健康宣教承担“出院前宣教—居家知识获取”的闭环：出院宣教记录复述结果与再宣教待办，宣教文章由科室负责人审核发布供患者端阅读并记录已读。计划与随访执行完成后，需要交付健康宣教模块补齐患者教育链路。

## What Changes

- 落地宣教知识管理：新增、编辑、发布、下架、置顶（同屏仅 1 篇置顶）、删除，发布/置顶/下架仅科室负责人可操作。
- 落地患者端宣教列表与详情：仅展示已发布文章（置顶优先、发布时间倒序），详情记录已读且幂等。
- 落地下架文章对患者端不可见、详情访问被拒绝。
- 落地出院宣教记录：内容、方式、复述结果；“需再宣教”必填复评计划与复评日期并生成待办，可完成复评；提交限定医护角色。

## Capabilities

### New Capabilities
（无）

### Modified Capabilities
- `health-education`: 明确文章状态流转（草稿/已发布/已下架）、置顶唯一性、已读幂等与出院宣教复述结果的校验口径。

## Impact

- 后端：`EduController`、`EduService`；表 `edu_article`、`edu_read`、`edu_discharge`。
- 前端：医护端 `Edu.vue`、患者端 `PEdu.vue`、`PEduDetail.vue`。
- 接口：`/api/edu/articles/*`、`/api/patient/edu/articles/*`、`/api/patients/{pid}/discharge-edu`、`/api/discharge-edu/*`。
