package com.stoma.controller;

import com.stoma.common.ApiResult;
import com.stoma.common.BizException;
import com.stoma.config.AuthContext;
import com.stoma.entity.*;
import com.stoma.repo.*;
import com.stoma.service.FollowupService;
import org.springframework.web.bind.annotation.*;
import java.util.*;

@RestController
public class PatientFollowupController {
    private final FollowupService followupService;
    private final PatientRepo patientRepo;
    private final FollowupPlanRepo planRepo;
    private final FollowupRecordRepo recordRepo;
    private final ScaleQuestionRepo questionRepo;
    public PatientFollowupController(FollowupService followupService, PatientRepo patientRepo, FollowupPlanRepo planRepo, FollowupRecordRepo recordRepo, ScaleQuestionRepo questionRepo) {
        this.followupService = followupService; this.patientRepo = patientRepo; this.planRepo = planRepo; this.recordRepo = recordRepo; this.questionRepo = questionRepo;
    }
    private Patient me() {
        SysUser u = AuthContext.require();
        return patientRepo.findAll().stream().filter(p -> u.getId().equals(p.getUserId())).findFirst().orElseThrow(() -> new BizException("患者档案不存在"));
    }
    @GetMapping("/api/patient/plans")
    public ApiResult<List<Map<String, Object>>> plans() {
        Patient p = me();
        return ApiResult.ok(planRepo.findByPatientIdOrderByPlanDateAsc(p.getId()).stream().map(pl -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("plan", pl); m.put("record", recordRepo.findByPlanId(pl.getId()).orElse(null));
            return m;
        }).toList());
    }
    @GetMapping("/api/patient/plans/{planId}")
    public ApiResult<Map<String, Object>> detail(@PathVariable Long planId) {
        Patient p = me();
        FollowupPlan pl = planRepo.findById(planId).orElseThrow(() -> new BizException("计划不存在"));
        if (!p.getId().equals(pl.getPatientId())) throw new BizException(403, "无权限");
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("plan", pl);
        m.put("questions", pl.getScaleId() == null ? List.of() : questionRepo.findByScaleIdAndEnabledTrueOrderBySeqAsc(pl.getScaleId()));
        m.put("record", recordRepo.findByPlanId(planId).orElse(null));
        return ApiResult.ok(m);
    }
    @PostMapping("/api/patient/plans/{planId}/submit")
    public ApiResult<FollowupRecord> submit(@PathVariable Long planId, @RequestBody Map<String, Object> body) {
        return ApiResult.ok(followupService.submit(planId, body, "PATIENT"));
    }
}
