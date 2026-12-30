package com.stoma.controller;

import com.stoma.common.ApiResult;
import com.stoma.config.AuthContext;
import com.stoma.entity.Patient;
import com.stoma.repo.*;
import com.stoma.service.PatientService;
import org.springframework.web.bind.annotation.*;
import java.util.*;

@RestController
public class PatientPortalController {
    private final PatientService patientService;
    private final PatientRepo patientRepo;
    private final FollowupPlanRepo planRepo;
    public PatientPortalController(PatientService patientService, PatientRepo patientRepo, FollowupPlanRepo planRepo) {
        this.patientService = patientService; this.patientRepo = patientRepo; this.planRepo = planRepo;
    }
    @PostMapping("/api/patient/bind-code")
    public ApiResult<Map<String, Object>> bindCode(@RequestBody Map<String, Object> body) {
        return ApiResult.ok(patientService.patientGenerateBindCode(
                body.get("phone") == null ? null : String.valueOf(body.get("phone")),
                body.get("inpatientNo") == null ? null : String.valueOf(body.get("inpatientNo"))));
    }
    @GetMapping("/api/patient/bind-status")
    public ApiResult<Map<String, Object>> bindStatus(@RequestParam String code) {
        return ApiResult.ok(patientService.patientBindStatus(code));
    }
    @GetMapping("/api/patient/me")
    public ApiResult<Map<String, Object>> me() {
        com.stoma.entity.SysUser u = AuthContext.require();
        Patient p = patientRepo.findAll().stream().filter(x -> u.getId().equals(x.getUserId())).findFirst().orElseThrow(() -> new com.stoma.common.BizException("患者档案不存在"));
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("patient", p);
        m.put("plans", planRepo.findByPatientIdOrderByPlanDateAsc(p.getId()));
        return ApiResult.ok(m);
    }
}
