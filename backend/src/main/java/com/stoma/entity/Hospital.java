package com.stoma.entity;

import jakarta.persistence.*;

@Entity
@Table(name = "org_hospital")
public class Hospital {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private String name;
    private String level;
    private String address;
    private String phone;
    private String status; // ACTIVE / DISABLED
    public Long getId() { return id; } public void setId(Long id) { this.id = id; }
    public String getName() { return name; } public void setName(String name) { this.name = name; }
    public String getLevel() { return level; } public void setLevel(String level) { this.level = level; }
    public String getAddress() { return address; } public void setAddress(String address) { this.address = address; }
    public String getPhone() { return phone; } public void setPhone(String phone) { this.phone = phone; }
    public String getStatus() { return status; } public void setStatus(String status) { this.status = status; }
}
