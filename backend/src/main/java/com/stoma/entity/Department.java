package com.stoma.entity;

import jakarta.persistence.*;

@Entity
@Table(name = "org_department")
public class Department {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private Long hospitalId;
    private String name;
    private String intro;
    private String status;
    public Long getId() { return id; } public void setId(Long id) { this.id = id; }
    public Long getHospitalId() { return hospitalId; } public void setHospitalId(Long hospitalId) { this.hospitalId = hospitalId; }
    public String getName() { return name; } public void setName(String name) { this.name = name; }
    public String getIntro() { return intro; } public void setIntro(String intro) { this.intro = intro; }
    public String getStatus() { return status; } public void setStatus(String status) { this.status = status; }
}
