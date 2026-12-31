package com.stoma.controller;

import com.stoma.common.ApiResult;
import com.stoma.common.BizException;
import com.stoma.config.AuthContext;
import com.stoma.entity.*;
import com.stoma.repo.*;
import com.stoma.service.LogService;
import com.stoma.service.PermissionService;
import com.stoma.service.SurveyReportService;
import org.springframework.web.bind.annotation.*;
import java.util.*;

@RestController
public class SurveyController {
    private final SurveyReportService sv;
    private final SurveyPushRepo pushRepo;
    private final PatientRepo patientRepo;
    private final FollowupPlanRepo planRepo;
    private final LogService logService;
    public SurveyController(SurveyReportService sv, SurveyPushRepo pushRepo, PatientRepo patientRepo, FollowupPlanRepo planRepo, LogService logService, PermissionService permService) {
        this.sv = sv; this.pushRepo = pushRepo; this.patientRepo = patientRepo; this.planRepo = planRepo; this.logService = logService; this.permService = permService;
    }
    private final PermissionService permService;
    private void requireHead() { permService.require("survey:manage"); }
    private Patient me() {
        SysUser u = AuthContext.require();
        return patientRepo.findAll().stream().filter(p -> u.getId().equals(p.getUserId())).findFirst().orElseThrow(() -> new BizException("患者档案不存在"));
    }
    private boolean inScope(Patient p) {
        SysUser u = AuthContext.require();
        return "HEAD".equals(u.getRole()) || u.getId().equals(p.getDoctorId());
    }
    @GetMapping("/api/survey/questions")
    public ApiResult<List<Map<String, Object>>> questions() {
        requireHead();
        return ApiResult.ok(sv.questions(false));
    }
    @PutMapping("/api/survey/questions")
    public ApiResult<List<Map<String, Object>>> saveQuestions(@RequestBody List<Map<String, Object>> list) {
        requireHead();
        sv.saveQuestions(list);
        return ApiResult.ok(sv.questions(false));
    }
    @GetMapping("/api/survey/patients")
    public ApiResult<List<Map<String, Object>>> surveyPatients() {
        SysUser u = AuthContext.require();
        List<Patient> patients = "HEAD".equals(u.getRole()) ? patientRepo.findAll() : patientRepo.findByDoctorId(u.getId());
        List<Map<String, Object>> out = new ArrayList<>();
        for (Patient p : patients) {
            boolean d180 = planRepo.findByPatientIdOrderByPlanDateAsc(p.getId()).stream().anyMatch(pl -> "D180".equals(pl.getTimepoint()) && "DONE".equals(pl.getStatus()));
            SurveyPush push = pushRepo.findByPatientId(p.getId()).orElse(null);
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("patientId", p.getId()); m.put("patientName", p.getName()); m.put("inpatientNo", p.getInpatientNo());
            m.put("d180Done", d180); m.put("push", push);
            out.add(m);
        }
        return ApiResult.ok(out);
    }
    @PostMapping("/api/survey/push")
    public ApiResult<SurveyPush> push(@RequestBody Map<String, Object> body) {
        if (body.get("patientId") == null) throw new BizException("患者必选");
        Long pid = Long.valueOf(String.valueOf(body.get("patientId")));
        Patient p = patientRepo.findById(pid).orElseThrow(() -> new BizException("患者不存在"));
        if (!inScope(p)) { logService.log("AUTH", "越权推送问卷:" + pid, "拒绝"); throw new BizException(403, "无权限操作该患者"); }
        return ApiResult.ok(sv.push(pid));
    }
    @PostMapping("/api/survey/push/{id}/remind")
    public ApiResult<SurveyPush> remind(@PathVariable Long id) {
        SurveyPush push = pushRepo.findById(id).orElseThrow(() -> new BizException("推送记录不存在"));
        Patient p = patientRepo.findById(push.getPatientId()).orElseThrow(() -> new BizException("患者不存在"));
        if (!inScope(p)) throw new BizException(403, "无权限操作该患者");
        return ApiResult.ok(sv.remind(id));
    }
    @GetMapping("/api/survey/summary")
    public ApiResult<Map<String, Object>> summary(@RequestParam(required = false) String from, @RequestParam(required = false) String to) {
        requireHead();
        return ApiResult.ok(sv.summary(from, to));
    }
    // ---- 患者端 ----
    @GetMapping("/api/patient/survey")
    public ApiResult<Map<String, Object>> mySurvey() {
        Patient p = me();
        SurveyPush push = pushRepo.findByPatientId(p.getId()).orElse(null);
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("push", push);
        m.put("questions", push == null ? List.of() : sv.questions(true));
        return ApiResult.ok(m);
    }
    @PostMapping("/api/patient/survey/{pushId}/submit")
    @SuppressWarnings("unchecked")
    public ApiResult<SurveyPush> submit(@PathVariable Long pushId, @RequestBody Map<String, Object> body) {
        Patient p = me();
        List<Map<String, Object>> answers = (List<Map<String, Object>>) body.getOrDefault("answers", List.of());
        return ApiResult.ok(sv.submit(pushId, p.getId(), answers));
    }
}
