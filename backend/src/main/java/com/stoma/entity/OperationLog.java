package com.stoma.entity;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "sys_operation_log")
public class OperationLog {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private Long userId;
    private String userName;
    private String type;
    private String target;
    private String result;
    private String ip;
    private LocalDateTime createdAt;
    public Long getId() { return id; } public void setId(Long id) { this.id = id; }
    public Long getUserId() { return userId; } public void setUserId(Long userId) { this.userId = userId; }
    public String getUserName() { return userName; } public void setUserName(String userName) { this.userName = userName; }
    public String getType() { return type; } public void setType(String type) { this.type = type; }
    public String getTarget() { return target; } public void setTarget(String target) { this.target = target; }
    public String getResult() { return result; } public void setResult(String result) { this.result = result; }
    public String getIp() { return ip; } public void setIp(String ip) { this.ip = ip; }
    public LocalDateTime getCreatedAt() { return createdAt; } public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }
}
