package com.stoma.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.stoma.common.BizException;
import com.stoma.config.AuthContext;
import com.stoma.entity.*;
import com.stoma.repo.*;
import org.springframework.stereotype.Service;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.*;

@Service
public class FollowupService {
    private final FollowupPlanRepo planRepo;
    private final FollowupRecordRepo recordRepo;
    private final ScaleRepo scaleRepo;
    private final ScaleQuestionRepo questionRepo;
    private final WarningRecordRepo warningRepo;
    private final PatientRepo patientRepo;
    private final PatientService patientService;
    private final LogService logService;
    private final TicketRepo ticketRepo;
    private final SurveyPushRepo surveyPushRepo;
    private final ObjectMapper mapper = new ObjectMapper();
    private final RuleService ruleService;
    private final SurveyReportService surveyReportService;
    public FollowupService(FollowupPlanRepo planRepo, FollowupRecordRepo recordRepo, ScaleRepo scaleRepo, ScaleQuestionRepo questionRepo,
                           WarningRecordRepo warningRepo, PatientRepo patientRepo, PatientService patientService, LogService logService,
                           TicketRepo ticketRepo, SurveyPushRepo surveyPushRepo, RuleService ruleService, SurveyReportService surveyReportService) {
        this.surveyReportService = surveyReportService;
        this.planRepo = planRepo; this.recordRepo = recordRepo; this.scaleRepo = scaleRepo; this.questionRepo = questionRepo;
        this.warningRepo = warningRepo; this.patientRepo = patientRepo; this.patientService = patientService; this.logService = logService;
        this.ticketRepo = ticketRepo; this.surveyPushRepo = surveyPushRepo; this.ruleService = ruleService;
    }
    private Long patientIdOf(FollowupPlan pl) { return pl.getPatientId(); }
    public FollowupPlan plan(Long planId) { return planRepo.findById(planId).orElseThrow(() -> new BizException("随访计划不存在")); }
    private Long scaleIdOf(FollowupPlan pl) {
        if (pl.getScaleId() != null) return pl.getScaleId();
        return scaleRepo.findByCode("SCALE_" + pl.getTimepoint()).map(sc -> {
            pl.setScaleId(sc.getId()); planRepo.save(pl); return sc.getId();
        }).orElse(null);
    }
    public Map<String, Object> detail(Long planId) {
        FollowupPlan pl = plan(planId);
        Patient p = patientRepo.findById(pl.getPatientId()).orElseThrow(() -> new BizException("患者不存在"));
        SysUser u = AuthContext.require();
        if ("DOCTOR".equals(u.getRole()) && !u.getId().equals(p.getDoctorId())) throw new BizException(403, "无权限访问该患者");
        if (pl.getReadAt() == null) { pl.setReadAt(LocalDateTime.now()); planRepo.save(pl); }
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("plan", pl); m.put("patient", p);
        Long sid = scaleIdOf(pl);
        List<ScaleQuestion> qs = sid == null ? List.of() : questionRepo.findByScaleIdAndEnabledTrueOrderBySeqAsc(sid);
        m.put("questions", qs);
        m.put("scale", sid == null ? null : scaleRepo.findById(sid).orElse(null));
        m.put("record", recordRepo.findByPlanId(planId).orElse(null));
        return m;
    }
    @SuppressWarnings("unchecked")
    public FollowupRecord submit(Long planId, Map<String, Object> body, String filledBy) {
        FollowupPlan pl = plan(planId);
        Patient p = patientRepo.findById(pl.getPatientId()).orElseThrow(() -> new BizException("患者不存在"));
        SysUser u = AuthContext.require();
        Long doctorId;
        if ("PATIENT".equals(filledBy)) {
            if (p.getUserId() == null || !p.getUserId().equals(u.getId())) throw new BizException(403, "无权限");
            if (!"ONLINE".equals(pl.getMode())) throw new BizException("该时点不是网络随访，无法自填");
            doctorId = p.getDoctorId();
        } else {
            if ("DOCTOR".equals(u.getRole()) && !u.getId().equals(p.getDoctorId())) throw new BizException(403, "无权限访问该患者");
            doctorId = "DOCTOR".equals(u.getRole()) ? u.getId() : p.getDoctorId();
        }
        if ("DONE".equals(pl.getStatus())) throw new BizException("该计划已完成随访");
        List<Map<String, Object>> answers = (List<Map<String, Object>>) body.getOrDefault("answers", List.of());
        Long sid = scaleIdOf(pl);
        List<ScaleQuestion> qs = sid == null ? List.of() : questionRepo.findByScaleIdAndEnabledTrueOrderBySeqAsc(sid);
        if (qs.isEmpty()) throw new BizException("该随访时点未配置量表，无法提交评分");
        int total = 0, max = 0; boolean hitWarn = false; List<Map<String, Object>> stored = new ArrayList<>();
        for (ScaleQuestion q : qs) {
            Map<String, Object> ans = answers.stream().filter(a -> String.valueOf(q.getId()).equals(String.valueOf(a.get("questionId")))).findFirst().orElse(null);
            int sc = 0; boolean warn = false;
            if (ans != null) {
                Object s = ans.get("score"); if (s != null) sc = (int) Math.round(Double.parseDouble(String.valueOf(s)));
                warn = Boolean.TRUE.equals(ans.get("warning"));
                if (ans.get("warning") == null && q.getOptions() != null) {
                    try {
                        List<Map<String, Object>> opts = (List<Map<String, Object>>) (List<?>) mapper.readValue(q.getOptions(), List.class);
                        Object idx = ans.get("optionIndex");
                        if (idx != null && opts.size() > Integer.parseInt(String.valueOf(idx))) warn = Boolean.TRUE.equals(opts.get(Integer.parseInt(String.valueOf(idx))).get("warning"));
                    } catch (Exception ignored) {}
                }
            }
            if (sc < 0) sc = 0;
            if (q.getMaxScore() != null && sc > q.getMaxScore()) sc = q.getMaxScore();
            total += sc; max += q.getMaxScore() == null ? 0 : q.getMaxScore();
            if (warn) hitWarn = true;
            Map<String, Object> row = new LinkedHashMap<>();
            row.put("questionId", q.getId()); row.put("question", q.getContent()); row.put("dimension", q.getDimension()); row.put("score", sc); row.put("warning", warn);
            stored.add(row);
        }
        double rate = max == 0 ? 1.0 : (double) total / max;
        double passRate = ruleService.passRate();
        double warnRate = ruleService.warnRate();
        String level = rate >= passRate ? "良好" : (rate >= warnRate ? "一般" : "需强化");
        LocalDate today = LocalDate.now();
        boolean late = pl.getPlanDate().isBefore(today);
        if (late && (body.get("lateReason") == null || String.valueOf(body.get("lateReason")).isBlank())) throw new BizException("已超过计划日，补录须填写未按时原因");
        FollowupRecord r = new FollowupRecord();
        r.setPlanId(planId); r.setPatientId(p.getId()); r.setDoctorId(doctorId); r.setTimepoint(pl.getTimepoint());
        r.setMode(pl.getMode()); r.setFilledBy(filledBy); r.setScaleId(sid);
        r.setTotalScore(total); r.setMaxScore(max); r.setMasteryRate(Math.round(rate * 1000) / 1000.0); r.setLevel(level);
        try { r.setAnswers(mapper.writeValueAsString(stored)); } catch (Exception e) { r.setAnswers("[]"); }
        r.setChiefComplaint(body.get("chiefComplaint") == null ? null : String.valueOf(body.get("chiefComplaint")));
        r.setAdvice(body.get("advice") == null ? null : String.valueOf(body.get("advice")));
        r.setMakeup(late); r.setLateReason(late ? String.valueOf(body.get("lateReason")) : null);
        r.setActualDate(today); r.setCreatedAt(LocalDateTime.now());
        FollowupRecord saved = recordRepo.save(r);
        pl.setStatus("DONE"); pl.setCompletedAt(LocalDateTime.now()); pl.setActualDate(today);
        if (late) { pl.setMakeup(true); pl.setLateReason(r.getLateReason()); }
        planRepo.save(pl);
        boolean warnFlag = hitWarn || rate < warnRate;
        if (warnFlag) {
            WarningRecord w = new WarningRecord();
            w.setPatientId(p.getId()); w.setPlanId(planId); w.setRecordId(saved.getId());
            String reason = ((hitWarn ? "命中预警症状" : "") + (rate < warnRate ? " 总分低于阈值(掌握率" + Math.round(rate * 100) + "%)" : "")).trim();
            w.setReason(reason);
            w.setStatus("PENDING"); w.setCreatedAt(LocalDateTime.now());
            warningRepo.save(w);
            pl.setStatus("DONE"); planRepo.save(pl);
        }
        logService.log("FOLLOWUP", "患者:" + p.getName() + " 时点:" + pl.getTimepoint(), "提交随访记录, 得分" + total + "/" + max);
        // 开启“随访后自动推送满意度问卷”时，按随访时点对应阶段自动推送（已推送/已提交则跳过）
        surveyReportService.autoPushAfterFollowup(patientIdOf(pl), pl.getTimepoint());
        return saved;
    }
    public FollowupPlan remind(Long planId) {
        FollowupPlan pl = plan(planId);
        if (!"ONLINE".equals(pl.getMode())) throw new BizException("仅网络随访支持催办");
        if (pl.getRemindedAt() != null) throw new BizException("该计划已催办过，不可重复催办");
        if ("DONE".equals(pl.getStatus())) throw new BizException("该计划已完成");
        pl.setRemindedAt(LocalDateTime.now()); planRepo.save(pl);
        logService.log("REMIND", "计划:" + planId, "催办一次");
        return pl;
    }
    public List<Map<String, Object>> todo(String keyword, String group) {
        patientService.refreshOverdue();
        SysUser u = AuthContext.require();
        LocalDate today = LocalDate.now();
        List<Patient> patients = "HEAD".equals(u.getRole()) ? patientRepo.findAll() : patientRepo.findByDoctorId(u.getId());
        List<Map<String, Object>> out = new ArrayList<>();
        for (Patient p : patients) {
            if (keyword != null && !keyword.isBlank() && !(p.getName().contains(keyword) || p.getInpatientNo().contains(keyword))) continue;
            for (FollowupPlan pl : planRepo.findByPatientIdOrderByPlanDateAsc(p.getId())) {
                String g;
                if ("DONE".equals(pl.getStatus())) g = "DONE";
                else if ("RISK".equals(pl.getStatus())) g = "RISK";
                else if ("OVERDUE".equals(pl.getStatus())) g = "OVERDUE";
                else if (pl.getPlanDate().isEqual(today)) g = "TODAY";
                else if (pl.getPlanDate().isEqual(today.plusDays(1))) g = "TOMORROW";
                else if (pl.getPlanDate().isBefore(today)) g = "OVERDUE";
                else g = "UPCOMING";
                if (group != null && !group.isBlank() && !group.equals(g)) continue;
                Map<String, Object> m = new LinkedHashMap<>();
                m.put("planId", pl.getId()); m.put("patientId", p.getId()); m.put("patientName", p.getName()); m.put("inpatientNo", p.getInpatientNo());
                m.put("timepoint", pl.getTimepoint()); m.put("planDate", pl.getPlanDate()); m.put("mode", pl.getMode()); m.put("status", pl.getStatus());
                m.put("unread", pl.getReadAt() == null && ("TODAY".equals(g) || "TOMORROW".equals(g) || "OVERDUE".equals(g) || "RISK".equals(g)));
                m.put("group", g); m.put("reminded", pl.getRemindedAt() != null);
                out.add(m);
            }
        }
        out.sort(Comparator.comparing((Map<String, Object> x) -> String.valueOf(x.get("planDate"))));
        return out;
    }
    public Map<String, Object> summary() {
        List<Map<String, Object>> all = todo(null, null);
        Map<String, Object> m = new LinkedHashMap<>();
        for (String g : List.of("TODAY", "TOMORROW", "OVERDUE", "RISK", "DONE")) {
            m.put(g, all.stream().filter(x -> g.equals(x.get("group"))).count());
        }
        m.put("list", all.stream().filter(x -> !"DONE".equals(x.get("group"))).limit(20).toList());
        // 待回复工单数：科室负责人统计全科，医护仅统计本人主管患者的工单
        SysUser cur = AuthContext.require();
        long pendingTickets = ticketRepo.findByStatus("PENDING").stream()
                .filter(t -> "HEAD".equals(cur.getRole()) || (t.getDoctorId() != null && t.getDoctorId().equals(cur.getId())))
                .count();
        m.put("pendingTickets", pendingTickets);
        return m;
    }
    public Map<String, Object> stats(String fromS, String toS, String timepoint) {
        SysUser u = AuthContext.require();
        LocalDate from = fromS == null || fromS.isBlank() ? LocalDate.now().minusMonths(6) : LocalDate.parse(fromS);
        LocalDate to = toS == null || toS.isBlank() ? LocalDate.now() : LocalDate.parse(toS);
        List<Patient> patients = "HEAD".equals(u.getRole()) ? patientRepo.findAll() : patientRepo.findByDoctorId(u.getId());
        long total = 0, done = 0, onTime = 0, overdue = 0, risk = 0;
        List<Map<String, Object>> detail = new ArrayList<>();
        for (Patient p : patients) {
            for (FollowupPlan pl : planRepo.findByPatientIdOrderByPlanDateAsc(p.getId())) {
                if (pl.getPlanDate().isBefore(from) || pl.getPlanDate().isAfter(to)) continue;
                if (timepoint != null && !timepoint.isBlank() && !timepoint.equals(pl.getTimepoint())) continue;
                total++;
                boolean isDone = "DONE".equals(pl.getStatus());
                if (isDone) { done++; if (!Boolean.TRUE.equals(pl.getMakeup())) onTime++; }
                if ("OVERDUE".equals(pl.getStatus()) || (isDone && Boolean.TRUE.equals(pl.getMakeup()))) overdue++;
                if ("RISK".equals(pl.getStatus())) risk++;
                Map<String, Object> row = new LinkedHashMap<>();
                row.put("patientId", p.getId()); row.put("patientName", p.getName()); row.put("inpatientNo", p.getInpatientNo());
                row.put("timepoint", pl.getTimepoint()); row.put("planDate", pl.getPlanDate()); row.put("status", pl.getStatus());
                detail.add(row);
            }
        }
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("total", total); m.put("done", done);
        m.put("completionRate", total == 0 ? 0 : Math.round(done * 1000.0 / total) / 10.0);
        m.put("onTimeRate", total == 0 ? 0 : Math.round(onTime * 1000.0 / total) / 10.0);
        m.put("overdueRate", total == 0 ? 0 : Math.round(overdue * 1000.0 / total) / 10.0);
        m.put("riskCount", risk);
        // 满意度均分：统计范围内已提交问卷各题得分的总体均值（按当前用户数据范围）
        Set<Long> scopeIds = new HashSet<>();
        for (Patient p : patients) scopeIds.add(p.getId());
        double satSum = 0; long satCnt = 0;
        for (SurveyPush sp : surveyPushRepo.findByStatus("SUBMITTED")) {
            if (sp.getSubmittedAt() == null || !scopeIds.contains(sp.getPatientId())) continue;
            LocalDate sd = sp.getSubmittedAt().toLocalDate();
            if (sd.isBefore(from) || sd.isAfter(to)) continue;
            try {
                List<?> arr = mapper.readValue(sp.getAnswers() == null ? "[]" : sp.getAnswers(), List.class);
                for (Object o : arr) {
                    if (o instanceof Map<?, ?> mm && mm.get("score") != null) {
                        satSum += Double.parseDouble(String.valueOf(mm.get("score"))); satCnt++;
                    }
                }
            } catch (Exception ignored) { }
        }
        m.put("satisfactionAvg", satCnt == 0 ? null : Math.round(satSum / satCnt * 100) / 100.0);
        m.put("satisfactionCount", satCnt);
        m.put("detail", detail);
        return m;
    }
}
