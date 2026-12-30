package com.stoma.entity;

import jakarta.persistence.*;
import lombok.Data;
import java.time.LocalDateTime;

@Data
@Entity
@Table(name = "pat_bind_code")
public class BindCode {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private Long patientId;
    private String code;
    private LocalDateTime expireAt;
    private Boolean used;
    private Long usedByUserId;
    private LocalDateTime createdAt;
}
