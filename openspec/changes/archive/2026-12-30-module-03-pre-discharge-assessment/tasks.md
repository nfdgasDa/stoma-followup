# Tasks

## 1. 实现

- [x] 1.1 新增出院前评估接口与查询接口（四维度、硬性指标、结论、原因、复评日期）
- [x] 1.2 硬性指标未达标时结论强制暂缓出院，原因与复评日期必填
- [x] 1.3 评估提交仅限医护角色，患者调用返回 403
- [x] 1.4 记录评估人与评估时间并写入操作日志

## 2. 前端

- [x] 2.1 医护端患者详情中的出院前评估表单与历史评估列表

## 3. 验证

- [x] 3.1 重新打包并重启服务
- [x] 3.2 运行 `node e2e/module-03-pre-discharge-assessment.mjs` 全部通过
- [x] 3.3 `openspec validate module-03-pre-discharge-assessment --strict` 通过并归档
