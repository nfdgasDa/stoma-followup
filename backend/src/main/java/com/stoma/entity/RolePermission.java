package com.stoma.entity;

import jakarta.persistence.*;

@Entity
@Table(name = "sys_role_permission", uniqueConstraints = @UniqueConstraint(columnNames = {"role", "permType", "permCode"}))
public class RolePermission {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private String role; // HEAD / DOCTOR / PATIENT
    private String permType; // MENU / OP
    private String permCode;
    public RolePermission() {}
    public RolePermission(String role, String permType, String permCode) { this.role = role; this.permType = permType; this.permCode = permCode; }
    public Long getId() { return id; } public void setId(Long id) { this.id = id; }
    public String getRole() { return role; } public void setRole(String role) { this.role = role; }
    public String getPermType() { return permType; } public void setPermType(String permType) { this.permType = permType; }
    public String getPermCode() { return permCode; } public void setPermCode(String permCode) { this.permCode = permCode; }
}
