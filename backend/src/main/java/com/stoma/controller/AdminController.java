package com.stoma.controller;

import com.stoma.common.ApiResult;
import com.stoma.common.BizException;
import com.stoma.config.AuthContext;
import com.stoma.entity.*;
import com.stoma.repo.*;
import com.stoma.service.LogService;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.*;

@RestController
@RequestMapping("/api/admin")
public class AdminController {
    private final SysUserRepo userRepo;
    private final HospitalRepo hospitalRepo;
    private final DepartmentRepo deptRepo;
    private final DictItemRepo dictRepo;
    private final OperationLogRepo logRepo;
    private final LogService logService;
    private final PatientRepo patientRepo;
    private final SurgeryInfoRepo surgeryRepo;
    private final FollowupPlanRepo planRepo;
    private final PasswordEncoder encoder;
    @Value("${app.base-url:http://localhost:8080}")
    private String baseUrl;
    public AdminController(SysUserRepo userRepo, HospitalRepo hospitalRepo, DepartmentRepo deptRepo, DictItemRepo dictRepo,
                           OperationLogRepo logRepo, LogService logService, PatientRepo patientRepo,
                           SurgeryInfoRepo surgeryRepo, FollowupPlanRepo planRepo, PasswordEncoder encoder) {
        this.userRepo = userRepo; this.hospitalRepo = hospitalRepo; this.deptRepo = deptRepo; this.dictRepo = dictRepo;
        this.logRepo = logRepo; this.logService = logService; this.patientRepo = patientRepo;
        this.surgeryRepo = surgeryRepo; this.planRepo = planRepo; this.encoder = encoder;
    }
    private void requireHead() { if (!AuthContext.isHead()) { logService.log("AUTH", "越权访问管理接口", "拒绝"); throw new BizException(403, "无权限：仅科室负责人可操作"); } }

    // ---- 医院 ----
    @GetMapping("/hospitals")
    public ApiResult<List<Hospital>> hospitals() { return ApiResult.ok(hospitalRepo.findAll()); }
    @PostMapping("/hospitals")
    public ApiResult<Hospital> addHospital(@RequestBody Hospital in) {
        requireHead();
        if (in.getName() == null || in.getName().isBlank()) throw new BizException("医院名称必填");
        in.setId(null);
        Hospital saved = hospitalRepo.save(in);
        logService.log("CREATE", "医院:" + saved.getName(), "成功");
        return ApiResult.ok(saved);
    }
    @PutMapping("/hospitals/{id}")
    public ApiResult<Hospital> updateHospital(@PathVariable Long id, @RequestBody Hospital in) {
        requireHead();
        Hospital h = hospitalRepo.findById(id).orElseThrow(() -> new BizException("医院不存在"));
        if (in.getName() == null || in.getName().isBlank()) throw new BizException("医院名称必填");
        h.setName(in.getName()); h.setLevel(in.getLevel()); h.setAddress(in.getAddress()); h.setPhone(in.getPhone());
        logService.log("UPDATE", "医院:" + id, "成功");
        return ApiResult.ok(hospitalRepo.save(h));
    }
    // ---- 科室 ----
    @GetMapping("/departments")
    public ApiResult<List<Department>> departments() { return ApiResult.ok(deptRepo.findAll()); }
    @PostMapping("/departments")
    public ApiResult<Department> addDept(@RequestBody Department d) {
        requireHead();
        if (d.getName() == null || d.getName().isBlank()) throw new BizException("科室名称必填");
        if (d.getHospitalId() == null && hospitalRepo.count() > 0) d.setHospitalId(hospitalRepo.findAll().get(0).getId());
        d.setId(null);
        d.setStatus(d.getStatus() == null ? "ACTIVE" : d.getStatus());
        Department saved = deptRepo.save(d);
        logService.log("CREATE", "科室:" + saved.getName(), "成功");
        return ApiResult.ok(saved);
    }
    @PutMapping("/departments/{id}")
    public ApiResult<Department> updateDept(@PathVariable Long id, @RequestBody Department in) {
        requireHead();
        Department d = deptRepo.findById(id).orElseThrow(() -> new BizException("科室不存在"));
        if (in.getName() != null) {
            if (in.getName().isBlank()) throw new BizException("科室名称必填");
            d.setName(in.getName());
        }
        if (in.getIntro() != null) d.setIntro(in.getIntro());
        if (in.getStatus() != null) d.setStatus(in.getStatus());
        if (in.getHospitalId() != null) d.setHospitalId(in.getHospitalId());
        Department saved = deptRepo.save(d);
        logService.log("UPDATE", "科室:" + saved.getName(), "成功");
        return ApiResult.ok(saved);
    }
    @DeleteMapping("/departments/{id}")
    public ApiResult<Void> deleteDept(@PathVariable Long id) {
        requireHead();
        Department d = deptRepo.findById(id).orElseThrow(() -> new BizException("科室不存在"));
        if (userRepo.findAll().stream().anyMatch(u -> id.equals(u.getDeptId()))) throw new BizException("该科室下存在用户，不可删除");
        if (patientRepo.findAll().stream().anyMatch(p -> id.equals(p.getDeptId()))) throw new BizException("该科室下存在患者档案，不可删除");
        deptRepo.delete(d);
        logService.log("DELETE", "科室:" + d.getName(), "成功");
        return ApiResult.ok();
    }
    // ---- 医护人员（含个人二维码） ----
    @GetMapping("/staff")
    public ApiResult<List<Map<String, Object>>> staff() {
        requireHead();
        String base = baseUrl == null ? "http://localhost:8080" : baseUrl.replaceAll("/+$", "");
        return ApiResult.ok(userRepo.findAll().stream()
                .filter(u -> !"PATIENT".equals(u.getRole()))
                .map(u -> {
                    Map<String, Object> m = userView(u);
                    m.put("qrContent", base + "/patient/register?staffId=" + u.getId());
                    return m;
                }).toList());
    }
    // ---- 用户/医护 ----
    @GetMapping("/users")
    public ApiResult<List<Map<String, Object>>> users(@RequestParam(required = false) String keyword,
                                                      @RequestParam(required = false) String role,
                                                      @RequestParam(required = false) String status) {
        requireHead();
        return ApiResult.ok(userRepo.findAll().stream()
                .filter(u -> keyword == null || keyword.isBlank() || (u.getRealName() != null && u.getRealName().contains(keyword)) || u.getUsername().contains(keyword))
                .filter(u -> role == null || role.isBlank() || role.equals(u.getRole()))
                .filter(u -> status == null || status.isBlank() || status.equals(u.getStatus()))
                .map(this::userView).toList());
    }
    @PostMapping("/users")
    public ApiResult<Map<String, Object>> addUser(@RequestBody SysUser in) {
        requireHead();
        if (in.getUsername() == null || in.getUsername().isBlank()) throw new BizException("账号必填");
        if (in.getRole() == null || in.getRole().isBlank()) throw new BizException("角色必选");
        if (in.getDeptId() == null) throw new BizException("所属科室必选");
        if (userRepo.existsByUsername(in.getUsername())) throw new BizException("账号已存在");
        if (in.getStaffNo() != null && !in.getStaffNo().isBlank() && userRepo.findAll().stream().anyMatch(x -> in.getStaffNo().equals(x.getStaffNo())))
            throw new BizException("工号已存在");
        in.setId(null);
        in.setPassword(encoder.encode("123456"));
        in.setStatus("ACTIVE");
        in.setMustChangePwd(true);
        SysUser saved = userRepo.save(in);
        logService.log("CREATE", "用户:" + saved.getUsername(), "成功");
        return ApiResult.ok(userView(saved));
    }
    @PutMapping("/users/{id}")
    public ApiResult<Map<String, Object>> updateUser(@PathVariable Long id, @RequestBody SysUser in) {
        requireHead();
        SysUser u = userRepo.findById(id).orElseThrow(() -> new BizException("用户不存在"));
        if (in.getRealName() != null) u.setRealName(in.getRealName());
        if (in.getRole() != null && !in.getRole().isBlank()) u.setRole(in.getRole());
        if (in.getDeptId() != null) u.setDeptId(in.getDeptId());
        if (in.getPhone() != null) u.setPhone(in.getPhone());
        if (in.getTitle() != null) u.setTitle(in.getTitle());
        if (in.getStaffNo() != null && !in.getStaffNo().equals(u.getStaffNo())) {
            if (userRepo.findAll().stream().anyMatch(x -> in.getStaffNo().equals(x.getStaffNo()))) throw new BizException("工号已存在");
            u.setStaffNo(in.getStaffNo());
        }
        logService.log("UPDATE", "用户:" + u.getUsername(), "成功");
        return ApiResult.ok(userView(userRepo.save(u)));
    }
    @PostMapping("/users/{id}/reset-password")
    public ApiResult<Void> resetPwd(@PathVariable Long id) {
        requireHead();
        SysUser u = userRepo.findById(id).orElseThrow(() -> new BizException("用户不存在"));
        u.setPassword(encoder.encode("123456")); u.setMustChangePwd(true);
        userRepo.save(u);
        logService.log("RESET_PWD", "用户:" + u.getUsername(), "成功");
        return ApiResult.ok();
    }
    @PostMapping("/users/{id}/toggle")
    public ApiResult<Void> toggle(@PathVariable Long id) {
        requireHead();
        SysUser u = userRepo.findById(id).orElseThrow(() -> new BizException("用户不存在"));
        if (u.getId().equals(AuthContext.require().getId())) throw new BizException("不能停用当前登录账号");
        u.setStatus("ACTIVE".equals(u.getStatus()) ? "DISABLED" : "ACTIVE");
        userRepo.save(u);
        logService.log("TOGGLE_USER", "用户:" + u.getUsername(), "状态=" + u.getStatus());
        return ApiResult.ok();
    }
    private Map<String, Object> userView(SysUser u) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", u.getId()); m.put("username", u.getUsername()); m.put("realName", u.getRealName());
        m.put("role", u.getRole()); m.put("deptId", u.getDeptId()); m.put("status", u.getStatus());
        m.put("phone", u.getPhone()); m.put("staffNo", u.getStaffNo()); m.put("title", u.getTitle());
        m.put("deptName", u.getDeptId() == null ? null : deptRepo.findById(u.getDeptId()).map(Department::getName).orElse(null));
        m.put("mustChangePwd", u.getMustChangePwd());
        return m;
    }
    // ---- 字典 ----
    @GetMapping("/dicts")
    public ApiResult<List<DictItem>> dicts(@RequestParam(required = false) String type, @RequestParam(required = false) Boolean enabledOnly) {
        if (type == null || type.isBlank()) return ApiResult.ok(dictRepo.findAll());
        return ApiResult.ok(Boolean.TRUE.equals(enabledOnly) ? dictRepo.findByTypeAndEnabledTrueOrderBySortAsc(type) : dictRepo.findByTypeOrderBySortAsc(type));
    }
    @PostMapping("/dicts")
    public ApiResult<DictItem> addDict(@RequestBody DictItem d) {
        requireHead(); d.setId(null); if (d.getEnabled() == null) d.setEnabled(true);
        logService.log("CREATE", "字典:" + d.getType() + "/" + d.getLabel(), "成功");
        return ApiResult.ok(dictRepo.save(d));
    }
    @PutMapping("/dicts/{id}")
    public ApiResult<DictItem> updateDict(@PathVariable Long id, @RequestBody DictItem in) {
        requireHead();
        DictItem d = dictRepo.findById(id).orElseThrow(() -> new BizException("字典项不存在"));
        if (in.getLabel() != null) d.setLabel(in.getLabel());
        if (in.getSort() != null) d.setSort(in.getSort());
        if (in.getEnabled() != null) d.setEnabled(in.getEnabled());
        logService.log("UPDATE", "字典:" + d.getType() + "/" + d.getLabel(), "成功");
        return ApiResult.ok(dictRepo.save(d));
    }
    @DeleteMapping("/dicts/{id}")
    public ApiResult<Void> deleteDict(@PathVariable Long id) {
        requireHead();
        DictItem d = dictRepo.findById(id).orElseThrow(() -> new BizException("字典项不存在"));
        if (isDictReferenced(d)) throw new BizException("该字典项已被引用，不可删除");
        if (Boolean.FALSE.equals(d.getEnabled())) throw new BizException("该字典项已停用，不可删除");
        dictRepo.delete(d);
        logService.log("DELETE", "字典:" + d.getType() + "/" + d.getLabel(), "成功");
        return ApiResult.ok();
    }
    /** 字典项是否被患者、手术信息或随访计划引用（按字典类型映射到业务字段） */
    private boolean isDictReferenced(DictItem d) {
        String v = d.getValue();
        if (v == null || v.isBlank() || d.getType() == null) return false;
        return switch (d.getType()) {
            case "gender" -> patientRepo.findAll().stream().anyMatch(p -> v.equals(p.getGender()))
                    || surgeryRepo.findAll().stream().anyMatch(s -> v.equals(s.getGender()));
            case "stomaType" -> surgeryRepo.findAll().stream().anyMatch(s -> v.equals(s.getStomaType()));
            case "stomaNature" -> surgeryRepo.findAll().stream().anyMatch(s -> v.equals(s.getStomaNature()));
            case "followupMode" -> planRepo.findAll().stream().anyMatch(p -> v.equals(p.getMode()));
            default -> false;
        };
    }
    // ---- 日志（只读） ----
    @GetMapping("/logs")
    public ApiResult<List<OperationLog>> logs(@RequestParam(required = false) String userName,
                                              @RequestParam(required = false) String type,
                                              @RequestParam(required = false) String from,
                                              @RequestParam(required = false) String to) {
        requireHead();
        LocalDateTime f = from == null || from.isBlank() ? null : LocalDate.parse(from).atStartOfDay();
        LocalDateTime t = to == null || to.isBlank() ? null : LocalDate.parse(to).atTime(23, 59, 59);
        return ApiResult.ok(logRepo.search(userName, type, f, t));
    }
}
