package com.stoma.controller;

import com.stoma.common.ApiResult;
import com.stoma.common.BizException;
import com.stoma.config.AuthContext;
import com.stoma.entity.*;
import com.stoma.repo.*;
import com.stoma.service.FollowupService;
import com.stoma.service.LogService;
import com.stoma.service.PermissionService;
import org.springframework.web.bind.annotation.*;
import java.time.LocalDateTime;
import java.util.*;

@RestController
public class FollowupController {
    private final FollowupService followupService;
    private final ScaleRepo scaleRepo;
    private final ScaleQuestionRepo questionRepo;
    private final FollowupRecordRepo recordRepo;
    private final WarningRecordRepo warningRepo;
    private final FollowupPlanRepo planRepo;
    private final LogService logService;
    public FollowupController(FollowupService followupService, ScaleRepo scaleRepo, ScaleQuestionRepo questionRepo, FollowupRecordRepo recordRepo,
                              WarningRecordRepo warningRepo, FollowupPlanRepo planRepo, LogService logService, PermissionService permService) {
        this.followupService = followupService; this.scaleRepo = scaleRepo; this.questionRepo = questionRepo;
        this.recordRepo = recordRepo; this.warningRepo = warningRepo; this.planRepo = planRepo; this.logService = logService; this.permService = permService;
    }
    private final PermissionService permService;
    private void requireHead() { permService.require("scale:manage"); }

    // ---- 量表 ----
    @GetMapping("/api/scales")
    public ApiResult<List<Map<String, Object>>> scales(@RequestParam(required = false) Boolean enabledOnly) {
        List<Scale> list = Boolean.TRUE.equals(enabledOnly) ? scaleRepo.findByEnabledTrue() : scaleRepo.findAll();
        return ApiResult.ok(list.stream().map(s -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("scale", s); m.put("questions", questionRepo.findByScaleIdOrderBySeqAsc(s.getId()));
            return m;
        }).toList());
    }
    @PostMapping("/api/scales")
    public ApiResult<Scale> addScale(@RequestBody Scale s) {
        requireHead(); s.setId(null); if (s.getEnabled() == null) s.setEnabled(true); if (s.getMaxScore() == null) s.setMaxScore(0);
        logService.log("CREATE", "量表:" + s.getName(), "成功");
        return ApiResult.ok(scaleRepo.save(s));
    }
    @PutMapping("/api/scales/{id}")
    public ApiResult<Scale> updateScale(@PathVariable Long id, @RequestBody Scale in) {
        requireHead();
        Scale s = scaleRepo.findById(id).orElseThrow(() -> new BizException("量表不存在"));
        if (in.getName() != null) s.setName(in.getName());
        if (in.getDescription() != null) s.setDescription(in.getDescription());
        if (in.getEnabled() != null) s.setEnabled(in.getEnabled());
        if (in.getTimepoint() != null) s.setTimepoint(in.getTimepoint());
        if (in.getMaxScore() != null) s.setMaxScore(in.getMaxScore());
        logService.log("UPDATE", "量表:" + s.getName(), "成功");
        return ApiResult.ok(scaleRepo.save(s));
    }
    @DeleteMapping("/api/scales/{id}")
    public ApiResult<Void> deleteScale(@PathVariable Long id) {
        requireHead();
        Scale s = scaleRepo.findById(id).orElseThrow(() -> new BizException("量表不存在"));
        if (recordRepo.existsByScaleId(id)) throw new BizException("该量表已有随访记录，不可删除");
        if (questionRepo.existsByScaleId(id)) questionRepo.deleteAll(questionRepo.findByScaleIdOrderBySeqAsc(id));
        scaleRepo.delete(s);
        logService.log("DELETE", "量表:" + s.getName(), "成功");
        return ApiResult.ok();
    }
    @PutMapping("/api/scales/{id}/questions")
    public ApiResult<List<ScaleQuestion>> saveQuestions(@PathVariable Long id, @RequestBody List<ScaleQuestion> qs) {
        requireHead();
        Scale s = scaleRepo.findById(id).orElseThrow(() -> new BizException("量表不存在"));
        List<ScaleQuestion> old = questionRepo.findByScaleIdOrderBySeqAsc(id);
        if (recordRepo.existsByScaleId(id)) throw new BizException("该量表已有随访记录，不可修改题目");
        questionRepo.deleteAll(old);
        int total = 0; int seq = 1;
        for (ScaleQuestion q : qs) {
            q.setId(null); q.setScaleId(id); q.setSeq(seq++);
            if (q.getEnabled() == null) q.setEnabled(true);
            if (q.getMaxScore() == null) q.setMaxScore(2);
            total += q.getMaxScore();
            questionRepo.save(q);
        }
        s.setMaxScore(total); scaleRepo.save(s);
        logService.log("UPDATE", "量表题目:" + s.getName(), "保存" + qs.size() + "题");
        return ApiResult.ok(questionRepo.findByScaleIdOrderBySeqAsc(id));
    }

    // ---- 待随访与记录 ----
    @GetMapping("/api/followups/todo")
    public ApiResult<List<Map<String, Object>>> todo(@RequestParam(required = false) String keyword, @RequestParam(required = false) String group) {
        return ApiResult.ok(followupService.todo(keyword, group));
    }
    @GetMapping("/api/followups/{planId}")
    public ApiResult<Map<String, Object>> detail(@PathVariable Long planId) { return ApiResult.ok(followupService.detail(planId)); }
    @PostMapping("/api/followups/{planId}/record")
    public ApiResult<FollowupRecord> submit(@PathVariable Long planId, @RequestBody Map<String, Object> body) {
        return ApiResult.ok(followupService.submit(planId, body, "STAFF"));
    }
    @PostMapping("/api/followups/{planId}/remind")
    public ApiResult<FollowupPlan> remind(@PathVariable Long planId) { return ApiResult.ok(followupService.remind(planId)); }
    @PutMapping("/api/followups/{planId}/adjust")
    public ApiResult<FollowupPlan> adjust(@PathVariable Long planId, @RequestBody Map<String, Object> body) {
        FollowupPlan pl = followupService.plan(planId);
        if ("DONE".equals(pl.getStatus())) throw new BizException("该计划已完成，不可调整");
        if (body.get("planDate") == null) throw new BizException("新计划日必填");
        java.time.LocalDate nd = java.time.LocalDate.parse(String.valueOf(body.get("planDate")));
        if (body.get("reason") == null || String.valueOf(body.get("reason")).isBlank()) throw new BizException("调整原因必填");
        pl.setPlanDate(nd); pl.setAdjustReason(String.valueOf(body.get("reason")));
        if (body.get("mode") != null) pl.setMode(String.valueOf(body.get("mode")));
        if (body.get("scaleId") != null) pl.setScaleId(Long.valueOf(String.valueOf(body.get("scaleId"))));
        logService.log("ADJUST_PLAN", "计划:" + planId + " 新日期:" + nd, "原因:" + pl.getAdjustReason());
        return ApiResult.ok(planRepo.save(pl));
    }
    @GetMapping("/api/followup-records")
    public ApiResult<List<FollowupRecord>> records(@RequestParam(required = false) Long patientId) {
        return ApiResult.ok(patientId == null ? recordRepo.findAll() : recordRepo.findByPatientIdOrderByCreatedAtAsc(patientId));
    }

    // ---- 预警 ----
    @GetMapping("/api/warnings")
    public ApiResult<List<WarningRecord>> warnings(@RequestParam(required = false) String status) {
        return ApiResult.ok(status == null || status.isBlank() ? warningRepo.findAll() : warningRepo.findByStatus(status));
    }
    @PostMapping("/api/warnings/{id}/handle")
    public ApiResult<WarningRecord> handle(@PathVariable Long id, @RequestBody Map<String, Object> body) {
        WarningRecord w = warningRepo.findById(id).orElseThrow(() -> new BizException("预警不存在"));
        if (body.get("result") == null || String.valueOf(body.get("result")).isBlank()) throw new BizException("处置结果必填");
        w.setResult(String.valueOf(body.get("result"))); w.setStatus("HANDLED");
        w.setHandledBy(AuthContext.require().getId()); w.setHandledAt(LocalDateTime.now());
        logService.log("HANDLE_WARNING", "预警:" + id, w.getResult());
        return ApiResult.ok(warningRepo.save(w));
    }

    // ---- 工作台与统计 ----
    @GetMapping("/api/dashboard/summary")
    public ApiResult<Map<String, Object>> summary() { return ApiResult.ok(followupService.summary()); }
    @GetMapping("/api/dashboard/stats")
    public ApiResult<Map<String, Object>> stats(@RequestParam(required = false) String from, @RequestParam(required = false) String to,
                                                @RequestParam(required = false) String timepoint) {
        return ApiResult.ok(followupService.stats(from, to, timepoint));
    }
}
