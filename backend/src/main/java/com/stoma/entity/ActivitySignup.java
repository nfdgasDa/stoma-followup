package com.stoma.entity;

import jakarta.persistence.*;
import lombok.Data;
import java.time.LocalDateTime;

@Data
@Entity
@Table(name = "act_signup", uniqueConstraints = @UniqueConstraint(columnNames = {"activityId", "patientId"}))
public class ActivitySignup {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private Long activityId;
    private Long patientId;
    private String name;
    private String phone;
    private LocalDateTime createdAt;
}
