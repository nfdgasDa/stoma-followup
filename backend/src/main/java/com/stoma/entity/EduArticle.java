package com.stoma.entity;

import jakarta.persistence.*;
import lombok.Data;
import java.time.LocalDateTime;

@Data
@Entity
@Table(name = "edu_article")
public class EduArticle {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private String title;
    private String category;
    @Column(columnDefinition = "TEXT") private String content;
    private String videoUrl;
    private String source;
    private String status; // DRAFT / PUBLISHED / OFFLINE
    private Boolean pinned;
    private Long authorId;
    private LocalDateTime publishedAt;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
}
