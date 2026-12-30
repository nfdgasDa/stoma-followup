package com.stoma.entity;

import jakarta.persistence.*;
import lombok.Data;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Data
@Entity
@Table(name = "edu_discharge")
public class DischargeEdu {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private Long patientId;
    private String content;
    private String mode; // 口头 / 示范 / 手册 / 视频
    private Long educatorId;
    private String educatorName;
    private LocalDateTime taughtAt;
    private String retellResult; // MASTERED / RETEACH
    @Column(columnDefinition = "TEXT") private String recheckPlan;
    private LocalDate recheckDate;
    private Boolean recheckDone;
    private LocalDateTime createdAt;
}
