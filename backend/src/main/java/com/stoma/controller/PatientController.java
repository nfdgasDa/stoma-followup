package com.stoma.controller;

import com.stoma.common.ApiResult;
import com.stoma.config.AuthContext;
import com.stoma.entity.*;
import com.stoma.repo.*;
import com.stoma.service.PatientService;
import org.springframework.web.bind.annotation.*;
import java.util.*;

@RestController
@RequestMapping("/api/patients")
public class PatientController {
    private final PatientService patientService;
    private final PatientRepo patientRepo;
    private final BindingRepo bindingRepo;
    private final SurgeryInfoRepo surgeryRepo;
    private final FollowupPlanRepo planRepo;
    private final SysUserRepo userRepo;
    private final DepartmentRepo deptRepo;
    public PatientController(PatientService patientService, PatientRepo patientRepo, BindingRepo bindingRepo, SurgeryInfoRepo surgeryRepo, FollowupPlanRepo planRepo,
                             SysUserRepo userRepo, DepartmentRepo deptRepo) {
        this.patientService = patientService; this.patientRepo = patientRepo; this.bindingRepo = bindingRepo; this.surgeryRepo = surgeryRepo; this.planRepo = planRepo;
        this.userRepo = userRepo; this.deptRepo = deptRepo;
    }
    private void requireStaff() {
        String r = AuthContext.require().getRole();
        if (!"HEAD".equals(r) && !"DOCTOR".equals(r)) throw new com.stoma.common.BizException(403, "无权限：仅医护可操作");
    }
    @GetMapping
    public ApiResult<List<Map<String, Object>>> list(@RequestParam(required = false) String keyword) {
        requireStaff();
        return ApiResult.ok(patientService.list(keyword).stream().map(this::view).toList());
    }
    @PostMapping
    public ApiResult<Map<String, Object>> create(@RequestBody Map<String, Object> body) { requireStaff(); return ApiResult.ok(view(patientService.create(body))); }
    @PutMapping("/{id}")
    public ApiResult<Map<String, Object>> update(@PathVariable Long id, @RequestBody Map<String, Object> body) { requireStaff(); return ApiResult.ok(view(patientService.updateArchive(id, body))); }
    @GetMapping("/{id}")
    public ApiResult<Map<String, Object>> detail(@PathVariable Long id) {
        Patient p = patientRepo.findById(id).orElseThrow(() -> new com.stoma.common.BizException("患者不存在"));
        patientService.checkScope(p);
        Map<String, Object> m = view(p);
        m.put("surgery", surgeryRepo.findByPatientId(id).orElse(null));
        m.put("plans", planRepo.findByPatientIdOrderByPlanDateAsc(id));
        m.put("bindings", bindingRepo.findByPatientIdOrderByIdDesc(id));
        return ApiResult.ok(m);
    }
    @PostMapping("/{id}/rebind")
    public ApiResult<Binding> rebind(@PathVariable Long id, @RequestBody Map<String, Object> body) {
        requireStaff();
        return ApiResult.ok(patientService.rebind(id, Long.valueOf(String.valueOf(body.get("newDoctorId"))), body.get("reason") == null ? null : String.valueOf(body.get("reason"))));
    }
    @PutMapping("/{id}/surgery")
    public ApiResult<SurgeryInfo> surgery(@PathVariable Long id, @RequestBody SurgeryInfo info) { requireStaff(); return ApiResult.ok(patientService.saveSurgery(id, info)); }
    @GetMapping("/{id}/surgery")
    public ApiResult<SurgeryInfo> getSurgery(@PathVariable Long id) {
        Patient p = patientRepo.findById(id).orElseThrow(() -> new com.stoma.common.BizException("患者不存在"));
        patientService.checkScope(p);
        return ApiResult.ok(surgeryRepo.findByPatientId(id).orElse(null));
    }
    @PostMapping("/{id}/plans/generate")
    public ApiResult<List<FollowupPlan>> genPlans(@PathVariable Long id) { requireStaff(); return ApiResult.ok(patientService.generatePlans(id)); }
    @GetMapping("/{id}/plans")
    public ApiResult<List<FollowupPlan>> plans(@PathVariable Long id) {
        Patient p = patientRepo.findById(id).orElseThrow(() -> new com.stoma.common.BizException("患者不存在"));
        patientService.checkScope(p);
        patientService.refreshOverdue();
        return ApiResult.ok(planRepo.findByPatientIdOrderByPlanDateAsc(id));
    }
    private Map<String, Object> view(Patient p) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", p.getId()); m.put("name", p.getName()); m.put("gender", p.getGender()); m.put("age", p.getAge());
        m.put("phone", p.getPhone()); m.put("inpatientNo", p.getInpatientNo()); m.put("deptId", p.getDeptId()); m.put("doctorId", p.getDoctorId());
        m.put("address", p.getAddress());
        m.put("familyName", p.getFamilyName()); m.put("familyRelation", p.getFamilyRelation()); m.put("familyPhone", p.getFamilyPhone());
        m.put("status", p.getStatus());
        m.put("deptName", p.getDeptId() == null ? null : deptRepo.findById(p.getDeptId()).map(d -> d.getName()).orElse(null));
        m.put("doctorName", p.getDoctorId() == null ? null : userRepo.findById(p.getDoctorId()).map(u -> u.getRealName()).orElse(null));
        m.put("bound", bindingRepo.findFirstByPatientIdAndStatus(p.getId(), "ACTIVE").isPresent());
        return m;
    }
}
