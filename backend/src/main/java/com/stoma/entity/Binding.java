package com.stoma.entity;

import jakarta.persistence.*;
import lombok.Data;
import java.time.LocalDateTime;

@Data
@Entity
@Table(name = "pat_binding")
public class Binding {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private Long patientId;
    private Long doctorId;
    private String status; // ACTIVE / RELEASED
    private LocalDateTime boundAt;
    private LocalDateTime releasedAt;
    private String releaseReason;
}
