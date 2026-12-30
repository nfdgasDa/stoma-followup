package com.stoma.entity;

import jakarta.persistence.*;
import lombok.Data;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Data
@Entity
@Table(name = "fu_record")
public class FollowupRecord {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private Long planId;
    private Long patientId;
    private Long doctorId;
    private String timepoint;
    private String mode;
    private String filledBy; // STAFF / PATIENT
    private Long scaleId;
    private Integer totalScore;
    private Integer maxScore;
    private Double masteryRate;
    private String level;
    @Column(columnDefinition = "TEXT")
    private String answers; // JSON
    private String chiefComplaint;
    private String advice;
    private Boolean makeup;
    private String lateReason;
    private LocalDate actualDate;
    private LocalDateTime createdAt;
}
