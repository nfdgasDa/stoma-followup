package com.stoma.entity;

import jakarta.persistence.*;
import lombok.Data;

@Data
@Entity
@Table(name = "fu_scale")
public class Scale {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private String code;
    private String name;
    private String timepoint;
    private String description;
    private Integer maxScore;
    private Boolean enabled;
    private String disease; // 病种
    private Long deptId; // 适用科室
}
