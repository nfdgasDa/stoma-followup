package com.stoma.entity;

import jakarta.persistence.*;

@Entity
@Table(name = "sys_user", uniqueConstraints = @UniqueConstraint(columnNames = "username"))
public class SysUser {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private String username;
    private String password;
    private String realName;
    private String role; // HEAD 科室负责人, DOCTOR 医护, PATIENT 患者
    private Long deptId;
    private String status; // ACTIVE / DISABLED
    private Boolean mustChangePwd;
    private String phone;
    private String staffNo;
    private String title;
    private Integer failCount;
    private java.time.LocalDateTime lockedUntil;
    private String qrToken;
    public Long getId() { return id; } public void setId(Long id) { this.id = id; }
    public String getUsername() { return username; } public void setUsername(String username) { this.username = username; }
    public String getPassword() { return password; } public void setPassword(String password) { this.password = password; }
    public String getRealName() { return realName; } public void setRealName(String realName) { this.realName = realName; }
    public String getRole() { return role; } public void setRole(String role) { this.role = role; }
    public Long getDeptId() { return deptId; } public void setDeptId(Long deptId) { this.deptId = deptId; }
    public String getStatus() { return status; } public void setStatus(String status) { this.status = status; }
    public Boolean getMustChangePwd() { return mustChangePwd; } public void setMustChangePwd(Boolean mustChangePwd) { this.mustChangePwd = mustChangePwd; }
    public String getPhone() { return phone; } public void setPhone(String phone) { this.phone = phone; }
    public String getStaffNo() { return staffNo; } public void setStaffNo(String staffNo) { this.staffNo = staffNo; }
    public String getTitle() { return title; } public void setTitle(String title) { this.title = title; }
    public Integer getFailCount() { return failCount; } public void setFailCount(Integer failCount) { this.failCount = failCount; }
    public java.time.LocalDateTime getLockedUntil() { return lockedUntil; } public void setLockedUntil(java.time.LocalDateTime lockedUntil) { this.lockedUntil = lockedUntil; }
    public String getQrToken() { return qrToken; } public void setQrToken(String qrToken) { this.qrToken = qrToken; }
}
