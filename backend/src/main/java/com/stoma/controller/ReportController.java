package com.stoma.controller;

import com.stoma.common.ApiResult;
import com.stoma.common.BizException;
import com.stoma.config.AuthContext;
import com.stoma.entity.Patient;
import com.stoma.entity.SysUser;
import com.stoma.repo.PatientRepo;
import com.stoma.service.LogService;
import com.stoma.service.PatientService;
import com.stoma.service.SurveyReportService;
import org.springframework.web.bind.annotation.*;
import java.util.Map;

@RestController
public class ReportController {
    private final SurveyReportService sv;
    private final PatientRepo patientRepo;
    private final PatientService patientService;
    private final LogService logService;
    public ReportController(SurveyReportService sv, PatientRepo patientRepo, PatientService patientService, LogService logService) {
        this.sv = sv; this.patientRepo = patientRepo; this.patientService = patientService; this.logService = logService;
    }
    @GetMapping("/api/reports/patient/{pid}")
    public ApiResult<Map<String, Object>> report(@PathVariable Long pid) {
        Patient p = patientRepo.findById(pid).orElseThrow(() -> new BizException("患者不存在"));
        patientService.checkScope(p);
        return ApiResult.ok(sv.report(pid));
    }
    @GetMapping("/api/patient/reports")
    public ApiResult<Map<String, Object>> myReport() {
        SysUser u = AuthContext.require();
        Patient p = patientRepo.findAll().stream().filter(x -> u.getId().equals(x.getUserId())).findFirst()
                .orElseThrow(() -> new BizException("患者档案不存在"));
        return ApiResult.ok(sv.report(p.getId()));
    }
}
