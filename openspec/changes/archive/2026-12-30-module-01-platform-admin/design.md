# Design

## Context

平台管理是其余 9 个 capability 的前置依赖：三端共用 `sys_user` 账号体系，数据范围按 `deptId` 与主管医护归属控制，字典为患者、手术、随访计划提供取值。当前实现为 Spring Boot 3.2 + JPA + Spring Security 无状态 Token，前端为 Vue 3 单页应用（构建产物并入 `static/`）。

## Goals / Non-Goals

**Goals:**
- 登录、鉴权、越权拦截、操作留痕在平台层统一完成，业务模块不再各自实现。
- 字典项删除安全：被引用或已停用的字典项不可删除。
- 提供可重复执行的接口验证脚本作为本模块验收证据。

**Non-Goals:**
- 不接入医院统一身份认证（SSO）与短信/微信登录。
- 不实现细粒度按钮级权限配置界面（角色权限预置在代码中）。

## Decisions

- **无状态 Token**：登录成功后由 `TokenStore`（内存）签发 UUID token，`AuthFilter` 解析后写入 `SecurityContext`；角色字段 `role` 取值为 `HEAD`/`STAFF`/`PATIENT`。原因：课程项目免去会话与集群同步成本。备选：JWT 自包含令牌，但需处理密钥与失效，本模块不采用。
- **密码存储**：BCrypt 加密；新增/重置密码统一为初始密码 123456 并置 `mustChangePwd=true`，登录后强制改密。
- **数据范围**：`HEAD`（科室负责人）可见全科，`STAFF` 仅可见 `doctorId` 为本人的患者；越权由 `requireHead()` 与各业务 Service 校验并写日志。
- **字典引用校验**：在 `AdminController.deleteDict` 按字典类型映射到 `PatientRepo`/`SurgeryInfoRepo`/`FollowupPlanRepo` 做存在性检查，命中即拒绝；已停用项同样拒绝，避免历史数据展示缺项。

## Risks / Trade-offs

- Token 存内存，服务重启后所有会话失效，需要重新登录；课程演示场景可接受。
- 字典引用校验采用全表扫描（`findAll().stream()`），数据量小可接受，数据量增大后应改为按字段 `countBy...` 查询。
- 角色权限为代码内预置，不支持动态分配菜单权限；与需求“仅科室负责人可分配角色”的简化理解一致。
