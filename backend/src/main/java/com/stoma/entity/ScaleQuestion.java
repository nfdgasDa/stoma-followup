package com.stoma.entity;

import jakarta.persistence.*;
import lombok.Data;

@Data
@Entity
@Table(name = "fu_scale_question")
public class ScaleQuestion {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private Long scaleId;
    private Integer seq;
    private String content;
    private String type; // SINGLE / MULTI / TEXT
    private String dimension;
    @Column(columnDefinition = "TEXT")
    private String options; // JSON: [{"label":"...","score":2,"warning":false}]
    private Integer maxScore;
    private Boolean enabled;
}
