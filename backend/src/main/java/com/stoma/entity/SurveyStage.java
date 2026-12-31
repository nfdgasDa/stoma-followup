package com.stoma.entity;

import jakarta.persistence.*;
import lombok.Data;

/** 满意度问卷阶段配置：每个随访阶段可单独开启 / 关闭 */
@Data
@Entity
@Table(name = "sv_stage")
public class SurveyStage {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private String code;   // D0 / D7 / D30 / D90 / D180
    private String title;  // 阶段名称
    private Integer sort;
    private Boolean enabled;
}
