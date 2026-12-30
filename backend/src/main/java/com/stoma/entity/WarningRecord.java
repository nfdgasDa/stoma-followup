package com.stoma.entity;

import jakarta.persistence.*;
import lombok.Data;
import java.time.LocalDateTime;

@Data
@Entity
@Table(name = "fu_warning")
public class WarningRecord {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private Long patientId;
    private Long planId;
    private Long recordId;
    private String reason;
    private String status; // PENDING / HANDLED
    private String result;
    private Long handledBy;
    private LocalDateTime handledAt;
    private LocalDateTime createdAt;
}
