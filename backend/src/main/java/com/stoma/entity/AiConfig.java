package com.stoma.entity;

import jakarta.persistence.*;
import lombok.Data;
import java.time.LocalDateTime;

@Data
@Entity
@Table(name = "ai_config")
public class AiConfig {
    @Id
    private Long id;
    @Column(columnDefinition = "TEXT") private String promptTemplate;
    @Column(columnDefinition = "TEXT") private String emergencyWords;
    private Boolean mockEnabled;
    private String model;
    private String apiKey;
    private LocalDateTime updatedAt;
}
