package com.stoma.entity;

import jakarta.persistence.*;
import lombok.Data;
import java.time.LocalDateTime;

@Data
@Entity
@Table(name = "ai_knowledge")
public class AiKnowledge {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private String title;
    @Column(columnDefinition = "TEXT") private String content;
    private String source;
    private String status; // PUBLISHED / DRAFT / OFFLINE
    private LocalDateTime updatedAt;
    private LocalDateTime createdAt;
}
