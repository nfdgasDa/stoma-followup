package com.stoma.entity;

import jakarta.persistence.*;

@Entity
@Table(name = "sys_config", uniqueConstraints = @UniqueConstraint(columnNames = "cfgKey"))
public class SysConfig {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private String cfgKey;
    private String cfgValue;
    private String remark;
    public SysConfig() {}
    public SysConfig(String cfgKey, String cfgValue, String remark) { this.cfgKey = cfgKey; this.cfgValue = cfgValue; this.remark = remark; }
    public Long getId() { return id; } public void setId(Long id) { this.id = id; }
    public String getCfgKey() { return cfgKey; } public void setCfgKey(String cfgKey) { this.cfgKey = cfgKey; }
    public String getCfgValue() { return cfgValue; } public void setCfgValue(String cfgValue) { this.cfgValue = cfgValue; }
    public String getRemark() { return remark; } public void setRemark(String remark) { this.remark = remark; }
}
