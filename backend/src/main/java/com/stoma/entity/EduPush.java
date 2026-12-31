package com.stoma.entity;

import jakarta.persistence.*;
import lombok.Data;
import java.time.LocalDateTime;

/** 宣教文章定向推送给患者 */
@Data
@Entity
@Table(name = "edu_push")
public class EduPush {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private Long articleId;
    private Long patientId;
    private Long pushedBy;
    private LocalDateTime pushedAt;
}
