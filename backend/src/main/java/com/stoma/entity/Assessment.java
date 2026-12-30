package com.stoma.entity;

import jakarta.persistence.*;
import lombok.Data;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Data
@Entity
@Table(name = "fu_assessment")
public class Assessment {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private Long patientId;
    private Long assessorId;
    private String assessorName;
    @Column(columnDefinition = "TEXT") private String dimLocal;      // 造口局部与身体状况
    @Column(columnDefinition = "TEXT") private String dimSelfCare;   // 自我护理准备
    @Column(columnDefinition = "TEXT") private String dimKnowledge;  // 疾病与造口知识
    @Column(columnDefinition = "TEXT") private String dimPsycho;     // 心理与社会支持
    private Boolean independentChange; // 独立完成 1 次造口袋更换（硬性指标）
    private String conclusion;         // ELIGIBLE 可出院 / DEFER 暂缓出院
    @Column(columnDefinition = "TEXT") private String deferReason;
    private LocalDate recheckDate;
    private LocalDateTime createdAt;
}
