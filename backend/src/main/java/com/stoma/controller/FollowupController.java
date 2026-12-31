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
import jakarta.annotation.PostConstruct;
import java.time.LocalDate;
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
    private final PlanTemplateRepo templateRepo;
    private final PatientRepo patientRepo;
    private final SysUserRepo userRepo;
    private final DepartmentRepo deptRepo;
    private final LogService logService;
    public FollowupController(FollowupService followupService, ScaleRepo scaleRepo, ScaleQuestionRepo questionRepo, FollowupRecordRepo recordRepo,
                              WarningRecordRepo warningRepo, FollowupPlanRepo planRepo, PlanTemplateRepo templateRepo, PatientRepo patientRepo,
                              SysUserRepo userRepo, DepartmentRepo deptRepo, LogService logService, PermissionService permService) {
        this.followupService = followupService; this.scaleRepo = scaleRepo; this.questionRepo = questionRepo;
        this.recordRepo = recordRepo; this.warningRepo = warningRepo; this.planRepo = planRepo; this.templateRepo = templateRepo;
        this.patientRepo = patientRepo; this.userRepo = userRepo; this.deptRepo = deptRepo; this.logService = logService; this.permService = permService;
    }
    private final PermissionService permService;
    private void requireHead() { permService.require("scale:manage"); }

    /** 首次启动初始化 5 条默认随访计划模板，与预置的 5 份量表按随访时点对应 */
    @PostConstruct
    public void initTemplates() {
        if (templateRepo.count() > 0) return;
        String[][] defs = {
            {"出院前评估", "FOLLOWUP", "D0", "0", "CLINIC", "主管医护", "出院当日完成；逾期 1 天提醒"},
            {"健康教育效果评价", "EDU", "D7", "7", "ONLINE", "主管医护", "出院后第 7 天；逾期 3 天推送复评"},
            {"自我护理能力评估", "FOLLOWUP", "D30", "30", "PHONE", "科室医护组", "出院后第 30 天；逾期 7 天升级失访风险"},
            {"心理社会适应评估", "FOLLOWUP", "D90", "90", "PHONE", "造口专科护士", "出院后第 90 天；逾期 7 天升级失访风险"},
            {"原发病监测与总评", "REVIEW", "D180", "180", "PHONE", "造口专科护士", "出院后第 180 天；完成后推送满意度问卷"}
        };
        for (String[] d : defs) {
            PlanTemplate t = new PlanTemplate();
            t.setName(d[0]); t.setTaskType(d[1]); t.setTimepoint(d[2]); t.setOffsetDays(Integer.valueOf(d[3]));
            t.setMode(d[4]); t.setStaffGroup(d[5]); t.setStrategy(d[6]); t.setEnabled(true);
            t.setScaleId(scaleRepo.findByCode("SCALE_" + d[2]).map(Scale::getId).orElse(null));
            t.setCreatedAt(LocalDateTime.now());
            templateRepo.save(t);
        }
    }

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
        requireHead();
        if (s.getName() == null || s.getName().isBlank()) throw new BizException("量表名称必填");
        if (s.getCode() == null || s.getCode().isBlank()) throw new BizException("量表编码必填");
        if (scaleRepo.findByCode(s.getCode().trim()).isPresent()) throw new BizException("量表编码已存在");
        s.setId(null); s.setCode(s.getCode().trim());
        if (s.getEnabled() == null) s.setEnabled(true); if (s.getMaxScore() == null) s.setMaxScore(0);
        if (s.getDisease() == null || s.getDisease().isBlank()) s.setDisease("通用");
        logService.log("CREATE", "量表:" + s.getName(), "编码=" + s.getCode() + " 病种=" + s.getDisease());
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
        if (in.getDisease() != null) s.setDisease(in.getDisease());
        if (in.getDeptId() != null) s.setDeptId(in.getDeptId());
        logService.log("UPDATE", "量表:" + s.getName(), "成功");
        return ApiResult.ok(scaleRepo.save(s));
    }
    @PostMapping("/api/scales/{id}/toggle")
    public ApiResult<Scale> toggleScale(@PathVariable Long id) {
        requireHead();
        Scale s = scaleRepo.findById(id).orElseThrow(() -> new BizException("量表不存在"));
        s.setEnabled(!Boolean.TRUE.equals(s.getEnabled()));
        scaleRepo.save(s);
        logService.log(s.getEnabled() ? "ENABLE" : "DISABLE", "量表:" + s.getName(), s.getEnabled() ? "开启" : "关闭");
        return ApiResult.ok(s);
    }
    @DeleteMapping("/api/scales/{id}")
    public ApiResult<Scale> deleteScale(@PathVariable Long id) {
        requireHead();
        Scale s = scaleRepo.findById(id).orElseThrow(() -> new BizException("量表不存在"));
        boolean referenced = recordRepo.existsByScaleId(id) || planRepo.findAll().stream().anyMatch(pl -> id.equals(pl.getScaleId()));
        if (referenced) {
            // 已被随访计划或记录引用：降级为停用，保留历史数据
            s.setEnabled(false);
            scaleRepo.save(s);
            logService.log("DISABLE", "量表:" + s.getName(), "已被随访计划/记录引用，降级为停用（保留历史数据）");
            return ApiResult.ok(s);
        }
        questionRepo.deleteAll(questionRepo.findByScaleIdOrderBySeqAsc(id));
        scaleRepo.delete(s);
        logService.log("DELETE", "量表:" + s.getName(), "成功");
        return ApiResult.ok(null);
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
    public ApiResult<List<Map<String, Object>>> records(@RequestParam(required = false) Long patientId,
                                                        @RequestParam(required = false) Long doctorId,
                                                        @RequestParam(required = false) String from,
                                                        @RequestParam(required = false) String to,
                                                        @RequestParam(required = false) String keyword) {
        SysUser u = AuthContext.require();
        LocalDate f = from == null || from.isBlank() ? null : LocalDate.parse(from);
        LocalDate t = to == null || to.isBlank() ? null : LocalDate.parse(to);
        Map<Long, String> pNames = new HashMap<>();
        for (Patient p : patientRepo.findAll()) pNames.put(p.getId(), p.getName());
        Map<Long, String> dNames = new HashMap<>();
        for (SysUser x : userRepo.findAll()) dNames.put(x.getId(), x.getRealName() == null ? x.getUsername() : x.getRealName());
        Map<Long, String> sNames = new HashMap<>();
        for (Scale sc : scaleRepo.findAll()) sNames.put(sc.getId(), sc.getName());
        List<Map<String, Object>> out = new ArrayList<>();
        for (FollowupRecord r : recordRepo.findAll()) {
            LocalDate day = r.getActualDate() != null ? r.getActualDate() : (r.getCreatedAt() == null ? null : r.getCreatedAt().toLocalDate());
            if (patientId != null && !patientId.equals(r.getPatientId())) continue;
            if (doctorId != null && !doctorId.equals(r.getDoctorId())) continue;
            if (f != null && (day == null || day.isBefore(f))) continue;
            if (t != null && (day == null || day.isAfter(t))) continue;
            String pn = pNames.getOrDefault(r.getPatientId(), "");
            if (keyword != null && !keyword.isBlank() && !pn.contains(keyword.trim())) continue;
            if ("DOCTOR".equals(u.getRole())) {
                Patient p = patientRepo.findById(r.getPatientId()).orElse(null);
                if (p == null || !u.getId().equals(p.getDoctorId())) continue;
            }
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", r.getId()); m.put("planId", r.getPlanId()); m.put("patientId", r.getPatientId()); m.put("patientName", pn);
            m.put("doctorId", r.getDoctorId()); m.put("doctorName", dNames.getOrDefault(r.getDoctorId(), "—"));
            m.put("timepoint", r.getTimepoint()); m.put("mode", r.getMode()); m.put("filledBy", r.getFilledBy());
            m.put("scaleId", r.getScaleId()); m.put("scaleName", sNames.get(r.getScaleId()));
            m.put("totalScore", r.getTotalScore()); m.put("maxScore", r.getMaxScore());
            m.put("masteryRate", r.getMasteryRate()); m.put("level", r.getLevel());
            m.put("chiefComplaint", r.getChiefComplaint()); m.put("advice", r.getAdvice());
            m.put("makeup", r.getMakeup()); m.put("lateReason", r.getLateReason());
            m.put("actualDate", r.getActualDate()); m.put("createdAt", r.getCreatedAt());
            m.put("answers", r.getAnswers());
            out.add(m);
        }
        out.sort(Comparator.comparing((Map<String, Object> x) -> String.valueOf(x.get("createdAt"))).reversed());
        return ApiResult.ok(out);
    }

    // ---- 随访计划模板（管理端配置：任务名称、任务类型、随访量表、医护群组、随访策略） ----
    @GetMapping("/api/plan-templates")
    public ApiResult<List<Map<String, Object>>> planTemplates() {
        SysUser u = AuthContext.require();
        if (!"HEAD".equals(u.getRole()) && !"DOCTOR".equals(u.getRole())) throw new BizException(403, "无权限");
        Map<Long, String> sNames = new HashMap<>();
        for (Scale sc : scaleRepo.findAll()) sNames.put(sc.getId(), sc.getName());
        Map<Long, String> dNames = new HashMap<>();
        for (Department d : deptRepo.findAll()) dNames.put(d.getId(), d.getName());
        List<Map<String, Object>> out = new ArrayList<>();
        for (PlanTemplate t : templateRepo.findAllByOrderByOffsetDaysAsc()) {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("template", t);
            m.put("scaleName", t.getScaleId() == null ? null : sNames.get(t.getScaleId()));
            m.put("deptName", t.getDeptId() == null ? null : dNames.get(t.getDeptId()));
            out.add(m);
        }
        return ApiResult.ok(out);
    }
    @PostMapping("/api/plan-templates")
    public ApiResult<PlanTemplate> addTemplate(@RequestBody PlanTemplate in) {
        permService.require("followup:execute");
        validateTemplate(in);
        in.setId(null);
        in.setEnabled(in.getEnabled() == null ? true : in.getEnabled());
        in.setCreatedAt(LocalDateTime.now());
        logService.log("CREATE", "随访计划:" + in.getName(), "时点=" + in.getTimepoint());
        return ApiResult.ok(templateRepo.save(in));
    }
    @PutMapping("/api/plan-templates/{id}")
    public ApiResult<PlanTemplate> updateTemplate(@PathVariable Long id, @RequestBody PlanTemplate in) {
        permService.require("followup:execute");
        PlanTemplate t = templateRepo.findById(id).orElseThrow(() -> new BizException("随访计划不存在"));
        validateTemplate(in);
        t.setName(in.getName()); t.setTaskType(in.getTaskType()); t.setTimepoint(in.getTimepoint());
        t.setOffsetDays(in.getOffsetDays()); t.setScaleId(in.getScaleId()); t.setStaffGroup(in.getStaffGroup());
        t.setMode(in.getMode()); t.setStrategy(in.getStrategy());
        if (in.getEnabled() != null) t.setEnabled(in.getEnabled());
        if (in.getDeptId() != null) t.setDeptId(in.getDeptId());
        logService.log("UPDATE", "随访计划:" + t.getName(), "成功");
        return ApiResult.ok(templateRepo.save(t));
    }
    @DeleteMapping("/api/plan-templates/{id}")
    public ApiResult<Void> deleteTemplate(@PathVariable Long id) {
        permService.require("followup:execute");
        PlanTemplate t = templateRepo.findById(id).orElseThrow(() -> new BizException("随访计划不存在"));
        templateRepo.delete(t);
        logService.log("DELETE", "随访计划:" + t.getName(), "成功");
        return ApiResult.ok();
    }
    private void validateTemplate(PlanTemplate in) {
        if (in.getName() == null || in.getName().isBlank()) throw new BizException("任务名称必填");
        if (in.getTaskType() == null || in.getTaskType().isBlank()) throw new BizException("任务类型必选");
        if (in.getTimepoint() == null || in.getTimepoint().isBlank()) throw new BizException("随访时点必填");
        if (in.getOffsetDays() == null || in.getOffsetDays() < 0) throw new BizException("随访策略（出院后第 N 天）须为非负整数");
        if (in.getStaffGroup() == null || in.getStaffGroup().isBlank()) throw new BizException("随访医护人员群组必选");
        if (in.getMode() == null || in.getMode().isBlank()) throw new BizException("随访方式必选");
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
