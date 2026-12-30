# Design

## Context

`med_surgery_info` 与 `pat_patient` 一对一（`patientId` 唯一业务键）。手术信息由 `PatientService.saveSurgery` 维护，`PatientController` 已限定医护调用（模块二新增 `requireStaff()`）。

## Goals / Non-Goals

**Goals:**
- 四项核心字段强校验，保证 `generatePlans` 读取 `dischargeDate` 时不出现空值。
- 同一患者仅保留一条有效手术信息，重复保存覆盖并保留原主键。

**Non-Goals:**
- 不接入 HIS/EMR 自动带出住院号、术式与出院日期。
- 不保留手术信息修改历史（仅记操作日志）。

## Decisions

- **覆盖更新**：先按 `patientId` 查旧记录，存在则复用其 `id` 保存，不存在则新增。
- **DTO 直接复用实体**：`SurgeryInfo` 作为请求体，不做字段级校验注解，必填校验集中在 Service 中，保证提示文案唯一。
- **权限**：写接口沿用 `requireStaff()`，患者令牌调用返回 403；读接口（患者详情内的 `surgery`）走 `checkScope`，仅主管医护/科室负责人/本人可见。

## Risks / Trade-offs

- 未校验出院日期不早于手术日期；如需严格校验可在下一迭代补充。
- 手机号、住院号与 `pat_patient` 未做强一致校验（允许家属手机号不同于患者手机号）。
