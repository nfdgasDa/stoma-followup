package com.stoma.entity;

import jakarta.persistence.*;
import lombok.Data;
import java.time.LocalDateTime;

@Data
@Entity
@Table(name = "ai_qa_record")
public class QaRecord {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private String question;
    @Column(columnDefinition = "TEXT") private String answer;
    private String matchedTitles;
    private Boolean emergencyHit;
    private Boolean transferred;
    private Boolean answered;
    private LocalDateTime createdAt;
}
