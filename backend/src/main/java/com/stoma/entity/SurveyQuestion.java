package com.stoma.entity;

import jakarta.persistence.*;
import lombok.Data;

@Data
@Entity
@Table(name = "sv_question")
public class SurveyQuestion {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private Integer seq;
    private String title;
    private String type; // SINGLE / TEXT
    private Boolean enabled;
}
