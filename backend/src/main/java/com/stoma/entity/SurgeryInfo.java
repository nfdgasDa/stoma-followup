package com.stoma.entity;

import jakarta.persistence.*;
import lombok.Data;
import java.time.LocalDate;

@Data
@Entity
@Table(name = "med_surgery_info")
public class SurgeryInfo {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private Long patientId;
    private String inpatientNo;
    private String name;
    private Integer age;
    private String gender;
    private String phone;
    private String surgeryName;
    private LocalDate surgeryDate;
    private LocalDate dischargeDate;
    private String stomaType;
    private String stomaNature;
    private String stomaPosition;
    private String primaryDisease;
    private String complications;
}
