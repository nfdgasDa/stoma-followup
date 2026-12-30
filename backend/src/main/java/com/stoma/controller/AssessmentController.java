package com.stoma.controller;

import com.stoma.common.ApiResult;
import com.stoma.common.BizException;
import com.stoma.config.AuthContext;
import com.stoma.entity.*;
import com.stoma.repo.*;
import com.stoma.service.LogService;
import com.stoma.service.PatientService;
import org.springframework.web.bind.annotation.*;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

@RestController
public class AssessmentController {
    private final AssessmentRepo repo;
    private final PatientRepo patientRepo;
    private final PatientService patientService;
    private final LogService logService;
    public AssessmentController(AssessmentRepo repo, PatientRepo patientRepo, PatientService patientService, LogService logService) {
        this.repo = repo; this.patientRepo = patientRepo; this.patientService = patientService; this.logService = logService;
    }
    @PostMapping("/api/patients/{pid}/assessments")
    public ApiResult<Assessment> create(@PathVariable Long pid, @RequestBody Assessment in) {
        SysUser operator = AuthContext.require();
        if (!"HEAD".equals(operator.getRole()) && !"DOCTOR".equals(operator.getRole()))
            throw new BizException(403, "无权限：仅医护可录入出院前评估");
        Patient p = patientRepo.findById(pid).orElseThrow(() -> new BizException("患者不存在"));
        patientService.checkScope(p);
        if (isBlank(in.getDimLocal()) || isBlank(in.getDimSelfCare()) || isBlank(in.getDimKnowledge()) || isBlank(in.getDimPsycho()))
            throw new BizException("四个维度均须录入评估结果");
        if (in.getIndependentChange() == null) throw new BizException("请评估硬性指标：独立完成1次造口袋更换");
        SysUser u = AuthContext.require();
        String conclusion = in.getConclusion();
        if (Boolean.FALSE.equals(in.getIndependentChange())) {
            if (!"DEFER".equals(conclusion) && !"暂缓出院".equals(conclusion))
                throw new BizException("硬性指标未达标，出院结论只能为暂缓出院");
            if (isBlank(in.getDeferReason())) throw new BizException("硬性指标未达标须填写原因");
            if (in.getRecheckDate() == null) throw new BizException("硬性指标未达标须填写复评日期");
        } else {
            if (conclusion == null) conclusion = "ELIGIBLE";
            if ("DEFER".equals(conclusion) || "暂缓出院".equals(conclusion)) {
                if (isBlank(in.getDeferReason())) throw new BizException("暂缓出院须填写原因");
                if (in.getRecheckDate() == null) throw new BizException("暂缓出院须填写复评日期");
            } else if (!"ELIGIBLE".equals(conclusion) && !"可出院".equals(conclusion)) {
                throw new BizException("出院结论只能为可出院或暂缓出院");
            }
        }
        in.setId(null); in.setPatientId(pid); in.setAssessorId(u.getId()); in.setAssessorName(u.getRealName());
        in.setConclusion(("ELIGIBLE".equals(conclusion) || "可出院".equals(conclusion)) ? "ELIGIBLE" : "DEFER");
        in.setCreatedAt(LocalDateTime.now());
        Assessment saved = repo.save(in);
        logService.log("ASSESS", "患者:" + p.getName(), "出院结论=" + saved.getConclusion());
        return ApiResult.ok(saved);
    }
    @GetMapping("/api/patients/{pid}/assessments")
    public ApiResult<List<Assessment>> list(@PathVariable Long pid) {
        Patient p = patientRepo.findById(pid).orElseThrow(() -> new BizException("患者不存在"));
        patientService.checkScope(p);
        return ApiResult.ok(repo.findByPatientIdOrderByCreatedAtDesc(pid));
    }
    private static boolean isBlank(String s) { return s == null || s.isBlank(); }
}
