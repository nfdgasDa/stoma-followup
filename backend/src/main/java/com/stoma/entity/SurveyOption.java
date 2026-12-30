package com.stoma.entity;

import jakarta.persistence.*;
import lombok.Data;

@Data
@Entity
@Table(name = "sv_option")
public class SurveyOption {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private Long questionId;
    private Integer seq;
    private String label;
    private Integer score;
}
