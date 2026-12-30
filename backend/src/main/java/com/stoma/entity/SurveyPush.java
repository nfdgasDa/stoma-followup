package com.stoma.entity;

import jakarta.persistence.*;
import lombok.Data;
import java.time.LocalDateTime;

@Data
@Entity
@Table(name = "sv_push")
public class SurveyPush {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private Long patientId;
    private String status; // PUSHED / SUBMITTED
    private Boolean reminded;
    private LocalDateTime pushedAt;
    private LocalDateTime remindedAt;
    private LocalDateTime submittedAt;
    @Column(columnDefinition = "TEXT") private String answers;
}
