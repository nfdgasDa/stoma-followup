# Proposal

## Why

平台管理（医院、科室、用户、角色、字典、操作日志）是整个随访系统的权限底座与基础数据来源，其余 9 个模块的账号、数据范围与字典取值均依赖本模块；先交付并验证本模块，才能按模块顺序推进后续开发与归档。

## What Changes

- 落地三端账号与基于 Token 的登录鉴权（BCrypt 密码、停用账号拒登、首次登录须改密）。
- 落地医院、科室、用户/医护、字典、操作日志五组管理接口与医护端“系统设置”页面。
- 为字典项删除补齐业务引用校验：患者、手术信息、随访计划正在引用的字典项（性别、造口类型、造口性质、随访方式）拒绝删除。

## Capabilities

### New Capabilities
（无）

### Modified Capabilities
- `platform-admin`: 细化 FR-ADM-01 用户管理（账号/工号唯一、初始密码与停用规则）与 FR-ADM-03 数据字典（删除前的引用校验）的验收口径，与已落地实现对齐。

## Impact

- 后端：`AuthController`、`AdminController`、`AuthService`、`AuthFilter`、`TokenStore`、`SecurityConfig`、`DataInitializer`、`LogService`。
- 数据表：`sys_user`、`org_hospital`、`org_department`、`sys_dict_item`、`sys_operation_log`。
- 前端：医护端 `StaffLogin.vue`、`System.vue`。
- 接口：`/api/auth/*`、`/api/admin/*`。
