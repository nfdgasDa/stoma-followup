package com.stoma.entity;

import jakarta.persistence.*;
import lombok.Data;
import java.time.LocalDateTime;

@Data
@Entity
@Table(name = "pat_patient")
public class Patient {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private String name;
    private String gender;
    private Integer age;
    private String phone;
    private String inpatientNo;
    private String address;
    private String familyName;
    private String familyRelation;
    private String familyPhone;
    private Long deptId;
    private Long doctorId;
    private String status; // ACTIVE / DISABLED
    private Long userId;
    private LocalDateTime createdAt;
}
