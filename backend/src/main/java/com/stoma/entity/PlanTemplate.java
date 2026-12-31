package com.stoma.entity;

import jakarta.persistence.*;
import lombok.Data;
import java.time.LocalDateTime;

/** 管理端维护的随访计划模板（任务名称、任务类型、随访量表、随访医护群组、随访策略） */
@Data
@Entity
@Table(name = "fu_plan_template")
public class PlanTemplate {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private String name;        // 任务名称
    private String taskType;    // 任务类型：FOLLOWUP 随访评估 / EDU 健康教育 / REVIEW 复查提醒
    private String timepoint;   // D0 / D7 / D30 / D90 / D180 或自定义编码
    private Integer offsetDays; // 随访策略：出院后第 N 天
    private Long scaleId;       // 随访量表
    private String staffGroup;  // 随访医护人员群组：主管医护 / 科室医护组 / 造口专科护士
    private Long deptId;        // 所属科室（可选）
    private String mode;        // 随访方式：CLINIC / PHONE / ONLINE
    private String strategy;    // 随访策略说明（提醒规则、逾期处理）
    private Boolean enabled;
    private LocalDateTime createdAt;
}
