package com.stoma.entity;

import jakarta.persistence.*;
import lombok.Data;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Data
@Entity
@Table(name = "fu_plan")
public class FollowupPlan {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private Long patientId;
    private String timepoint; // D0, D7, D30, D90, D180
    private LocalDate planDate;
    private LocalDate originalPlanDate;
    private String status; // PENDING / DONE / OVERDUE / RISK
    private String mode; // PHONE / ONLINE / CLINIC
    private Long scaleId;
    private String adjustReason;
    private LocalDateTime readAt;
    private LocalDateTime remindedAt;
    private LocalDateTime completedAt;
    private LocalDate actualDate;
    private String lateReason;
    private Boolean makeup;
    private LocalDateTime createdAt;
}
