# Tasks

## 1. 后端接口与数据

- [x] 1.1 登录、登出、当前用户接口（`AuthController`/`AuthService`），BCrypt 校验与停用账号拦截
- [x] 1.2 Token 签发与 `AuthFilter` 鉴权、`SecurityConfig` 放行规则
- [x] 1.3 医院、科室、用户/医护、字典、操作日志管理接口（`AdminController`）
- [x] 1.4 初始化医院“重庆医科大学附属第一医院”、科室“肠外科”、管理员 admin 及五类字典项
- [x] 1.5 字典项删除增加业务引用校验（患者、手术信息、随访计划）与已停用保护
- [x] 1.6 操作日志统一写入（登录、新增、修改、重置密码、启停、删除）

## 2. 前端页面

- [x] 2.1 医护端登录页：账号密码登录、错误提示、首次登录提示改密
- [x] 2.2 系统设置页：用户管理（查询/新增/编辑/重置密码/启停）、医院与科室、字典、操作日志

## 3. 验证

- [x] 3.1 `mvn -q -DskipTests package` 构建通过并重启服务
- [x] 3.2 运行 `node e2e/module-01-platform-admin.mjs`：登录、越权 403、用户新增/重复校验/停用拒登/重置密码、字典停用与删除保护、日志检索全部通过
- [x] 3.3 `openspec validate module-01-platform-admin --strict` 通过并归档
