# Design

## Context

患者通过绑定码与主管医护建立 `pat_binding` 关系；患者手机号同时是患者端登录账号（初始密码 123456）。当前 `PatientService` 已实现建档、绑定码、绑定、改绑，但：`patientBind` 先判失效再判已绑定，导致已绑定患者重复扫码得到 1001 而非规格要求的 1002；`PatientController` 的写接口未限定医护角色，患者 token 也能调用改绑。

## Goals / Non-Goals

**Goals:**
- 规格中 1001/1002 两个业务子码在重复扫码场景下与实现一致。
- 写操作仅限 `HEAD`/`DOCTOR` 角色，越权返回 403。
- 绑定码 24 小时有效、一次一用，可被接口验收脚本覆盖。

**Non-Goals:**
- 不实现短信验证码与微信绑定。
- 不实现真正扫码解析（二维码内容为 `stoma://bind?code=xxxxxx` 文本，由页面输入或识别）。

## Decisions

- **校验顺序**：先按绑定码定位患者，若患者已有 `ACTIVE` 绑定直接返回 1002；再校验绑定码是否已使用或过期返回 1001。原因：已绑定患者重复扫码在规格中应得到“已绑定”提示，而不是“绑定码已失效”。
- **绑定码生成**：6 位数字（`000000` 补零），`expireAt = now + 24h`，`used=false`；生成即落库并记 `BIND_CODE` 日志。
- **改绑**：`rebind` 需 `newDoctorId` 与 `reason`，目标账号必须是 `DOCTOR` 或 `HEAD`；旧绑定置 `RELEASED` 并写 `releasedAt`、`releaseReason`，新绑定置 `ACTIVE`，同时更新 `pat_patient.doctorId`。
- **角色守卫**：在 `PatientController` 增加 `requireStaff()`，对列表、建档、绑定码、改绑、手术信息、计划生成统一拦截非医护角色。

## Risks / Trade-offs

- 绑定码直接使用明文 6 位数字，未做防爆破限流；课程演示场景可接受，接口验收中已覆盖错误码校验。
- 绑定码不清理历史记录，长期运行 `pat_bind_code` 会持续增长；本期不做归档。
- 患者账号按手机号自动创建且不强制改密；与“首次登录须改密”仅针对后台新增用户的口径一致。
