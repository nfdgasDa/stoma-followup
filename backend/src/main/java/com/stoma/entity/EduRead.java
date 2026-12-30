package com.stoma.entity;

import jakarta.persistence.*;
import lombok.Data;
import java.time.LocalDateTime;

@Data
@Entity
@Table(name = "edu_read", uniqueConstraints = @UniqueConstraint(columnNames = {"articleId", "patientId"}))
public class EduRead {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private Long articleId;
    private Long patientId;
    private LocalDateTime readAt;
}
