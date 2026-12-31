package com.stoma.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.stoma.common.BizException;
import com.stoma.entity.*;
import com.stoma.repo.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import jakarta.annotation.PostConstruct;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.*;

@Service
public class SurveyReportService {
    private final SurveyQuestionRepo qRepo;
    private final SurveyOptionRepo oRepo;
    private final SurveyPushRepo pushRepo;
    private final PatientRepo patientRepo;
    private final FollowupPlanRepo planRepo;
    private final FollowupRecordRepo recordRepo;
    private final WarningRecordRepo warningRepo;
    private final SurgeryInfoRepo surgeryRepo;
    private final LogService logService;
    private final SurveyStageRepo stageRepo;
    private final SysConfigRepo configRepo;
    private final ObjectMapper mapper = new ObjectMapper();
    public static final String DISCLAIMER = "本报告仅汇总您的随访记录与自评数据，用于健康管理与护理参考，不构成医学诊断或治疗意见；如有不适请及时就医或联系您的医护人员。";
    private static final List<String> TP_ORDER = List.of("D0", "D7", "D30", "D90", "D180");

    public SurveyReportService(SurveyQuestionRepo qRepo, SurveyOptionRepo oRepo, SurveyPushRepo pushRepo, PatientRepo patientRepo,
                               FollowupPlanRepo planRepo, FollowupRecordRepo recordRepo, WarningRecordRepo warningRepo,
                               SurgeryInfoRepo surgeryRepo, LogService logService, SurveyStageRepo stageRepo, SysConfigRepo configRepo) {
        this.qRepo = qRepo; this.oRepo = oRepo; this.pushRepo = pushRepo; this.patientRepo = patientRepo;
        this.planRepo = planRepo; this.recordRepo = recordRepo; this.warningRepo = warningRepo;
        this.surgeryRepo = surgeryRepo; this.logService = logService; this.stageRepo = stageRepo; this.configRepo = configRepo;
    }
    /** 默认问卷阶段：与随访时点一致（D0/D7/D30/D90/D180），均可单独开关 */
    @PostConstruct
    public void initStages() {
        if (stageRepo.count() > 0) return;
        String[][] defs = {{"D0", "出院前阶段"}, {"D7", "出院后 1 周"}, {"D30", "出院后 1 个月"}, {"D90", "出院后 3 个月"}, {"D180", "出院后 6 个月（末期总评）"}};
        int sort = 1;
        for (String[] d : defs) {
            SurveyStage st = new SurveyStage();
            st.setCode(d[0]); st.setTitle(d[1]); st.setSort(sort++); st.setEnabled(true);
            stageRepo.save(st);
        }
    }
    public List<SurveyStage> stages() { return stageRepo.findAllByOrderBySortAsc(); }
    @Transactional
    public List<SurveyStage> saveStages(List<Map<String, Object>> list) {
        if (list == null || list.isEmpty()) throw new BizException("问卷阶段不能为空");
        for (Map<String, Object> row : list) {
            String code = row.get("code") == null ? "" : String.valueOf(row.get("code"));
            SurveyStage st = stageRepo.findByCode(code).orElseThrow(() -> new BizException("问卷阶段不存在：" + code));
            if (row.get("title") != null) {
                String title = String.valueOf(row.get("title")).trim();
                if (title.isBlank()) throw new BizException("阶段名称不能为空");
                st.setTitle(title);
            }
            if (row.get("enabled") != null) st.setEnabled(Boolean.parseBoolean(String.valueOf(row.get("enabled"))));
            stageRepo.save(st);
        }
        logService.log("UPDATE", "满意度问卷阶段", "保存阶段配置");
        return stageRepo.findAllByOrderBySortAsc();
    }
    public boolean autoPushEnabled() {
        return configRepo.findByCfgKey("survey.autoPush").map(c -> "1".equals(c.getCfgValue()) || "true".equalsIgnoreCase(c.getCfgValue())).orElse(false);
    }
    public void setAutoPush(boolean on) {
        SysConfig c = configRepo.findByCfgKey("survey.autoPush").orElseGet(() -> { SysConfig n = new SysConfig(); n.setCfgKey("survey.autoPush"); n.setRemark("随访提交后自动推送对应阶段的满意度问卷"); return n; });
        c.setCfgValue(on ? "1" : "0");
        configRepo.save(c);
    }
    public boolean hasAutoPushFlag() { return autoPushEnabled(); }
    private SurveyPush latestPush(Long patientId) {
        List<SurveyPush> list = pushRepo.findByPatientIdOrderByIdDesc(patientId);
        return list.isEmpty() ? null : list.get(0);
    }
    private SurveyPush activePush(Long patientId) {
        List<SurveyPush> list = pushRepo.findByPatientIdOrderByIdDesc(patientId);
        return list.stream().filter(x -> "PUSHED".equals(x.getStatus())).findFirst().orElse(list.isEmpty() ? null : list.get(0));
    }
    // ---------- 问卷管理 ----------
    public List<Map<String, Object>> questions(boolean enabledOnly) {
        List<SurveyQuestion> qs = enabledOnly ? qRepo.findByEnabledTrueOrderBySeqAsc() : qRepo.findAllByOrderBySeqAsc();
        List<Map<String, Object>> out = new ArrayList<>();
        for (SurveyQuestion q : qs) {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", q.getId()); m.put("seq", q.getSeq()); m.put("title", q.getTitle()); m.put("type", q.getType()); m.put("enabled", q.getEnabled());
            m.put("options", oRepo.findByQuestionIdOrderBySeqAsc(q.getId()));
            out.add(m);
        }
        return out;
    }
    @Transactional
    public void saveQuestions(List<Map<String, Object>> list) {
        if (list == null || list.isEmpty()) throw new BizException("问卷至少需要 1 道题目");
        int single = 0;
        for (Map<String, Object> q : list) {
            String type = q.get("type") == null ? "SINGLE" : String.valueOf(q.get("type"));
            if (!"SINGLE".equals(type) && !"TEXT".equals(type)) throw new BizException("题型仅支持单选题或建议题");
            if ("SINGLE".equals(type)) single++;
        }
        if (single < 1) throw new BizException("问卷至少需要 1 道单选题");
        // 按题干+题型复用已有题目，避免每次保存重建题目导致 ID 变化、历史作答统计失配
        Map<String, SurveyQuestion> existing = new LinkedHashMap<>();
        Map<Long, SurveyQuestion> byId = new HashMap<>();
        for (SurveyQuestion old : qRepo.findAllByOrderBySeqAsc()) {
            existing.putIfAbsent(old.getTitle().trim() + "|" + old.getType(), old);
            byId.put(old.getId(), old);
        }
        Set<Long> keepIds = new HashSet<>();
        int seq = 1;
        for (Map<String, Object> q : list) {
            String title = q.get("title") == null ? "" : String.valueOf(q.get("title")).trim();
            String type = String.valueOf(q.getOrDefault("type", "SINGLE"));
            if (title.isBlank()) throw new BizException("题目不能为空");
            Object optsObj = q.get("options");
            if ("SINGLE".equals(type) && (!(optsObj instanceof List<?> optsCheck) || optsCheck.size() < 2)) throw new BizException("单选题至少需要 2 个选项：" + title);
            SurveyQuestion nq = null;
            if (q.get("id") != null) {
                try { nq = byId.get(Long.valueOf(String.valueOf(q.get("id")))); } catch (Exception ignored) { }
            }
            if (nq == null) nq = existing.get(title + "|" + type);
            if (nq != null && keepIds.contains(nq.getId())) nq = null;
            if (nq == null) { nq = new SurveyQuestion(); nq.setTitle(title); nq.setType(type); }
            else { nq.setTitle(title); nq.setType(type); }
            nq.setSeq(seq++);
            nq.setEnabled(q.get("enabled") == null || Boolean.parseBoolean(String.valueOf(q.get("enabled"))));
            nq = qRepo.save(nq);
            keepIds.add(nq.getId());
            if ("SINGLE".equals(nq.getType())) {
                oRepo.deleteByQuestionId(nq.getId());
                List<?> opts = (List<?>) optsObj;
                for (int i = 0; i < opts.size(); i++) {
                    Map<?, ?> o = (Map<?, ?>) opts.get(i);
                    SurveyOption no = new SurveyOption();
                    no.setQuestionId(nq.getId()); no.setSeq(i + 1);
                    no.setLabel(o.get("label") == null ? "" : String.valueOf(o.get("label")));
                    no.setScore(o.get("score") == null ? 0 : Integer.parseInt(String.valueOf(o.get("score"))));
                    oRepo.save(no);
                }
            }
        }
        // 删除本次保存中被移除的旧题目及其选项
        for (SurveyQuestion old : qRepo.findAll()) {
            if (!keepIds.contains(old.getId())) { oRepo.deleteByQuestionId(old.getId()); qRepo.delete(old); }
        }
        logService.log("UPDATE", "满意度问卷", "保存题目");
    }
    /** 作答与题目匹配：优先 questionId，历史题目重建导致 ID 变化时按题干兜底 */
    private boolean answerMatches(SurveyQuestion q, Map<String, Object> a) {
        if (String.valueOf(q.getId()).equals(String.valueOf(a.get("questionId")))) return true;
        return a.get("title") != null && q.getTitle() != null && q.getTitle().trim().equals(String.valueOf(a.get("title")).trim());
    }
    // ---------- 推送与回收 ----------
    public SurveyPush push(Long patientId) { return push(patientId, null, false); }
    public SurveyPush push(Long patientId, String stage) { return push(patientId, stage, false); }
    public SurveyPush push(Long patientId, String stage, boolean auto) {
        Patient p = patientRepo.findById(patientId).orElseThrow(() -> new BizException("患者不存在"));
        List<FollowupPlan> plans = planRepo.findByPatientIdOrderByPlanDateAsc(patientId);
        String stCode = stage == null || stage.isBlank() ? null : stage.trim();
        SurveyPush push = new SurveyPush();
        if (stCode == null) {
            boolean d180Done = plans.stream().anyMatch(pl -> "D180".equals(pl.getTimepoint()) && "DONE".equals(pl.getStatus()));
            if (!d180Done) throw new BizException("未到推送时点：第 6 个月（D180）随访尚未完成，不可推送满意度问卷");
            SurveyPush exist = latestPush(patientId);
            if (exist != null) {
                if ("SUBMITTED".equals(exist.getStatus())) throw new BizException("该患者已提交问卷");
                throw new BizException("已向该患者推送问卷，无需重复推送");
            }
        } else {
            SurveyStage st = stageRepo.findByCode(stCode).orElseThrow(() -> new BizException("问卷阶段不存在：" + stCode));
            if (!Boolean.TRUE.equals(st.getEnabled())) throw new BizException("该阶段问卷已关闭，不可推送");
            boolean tpDone = plans.stream().anyMatch(pl -> stCode.equals(pl.getTimepoint()) && "DONE".equals(pl.getStatus()));
            if (!tpDone) throw new BizException("未到推送时点：" + st.getTitle() + "（" + stCode + "）随访尚未完成，不可推送该阶段问卷");
            List<SurveyPush> same = pushRepo.findByPatientIdOrderByIdDesc(patientId).stream().filter(x -> stCode.equals(x.getStage())).toList();
            if (!same.isEmpty()) {
                if (same.stream().anyMatch(x -> "SUBMITTED".equals(x.getStatus()))) throw new BizException("该患者已提交该阶段问卷");
                throw new BizException("已向该患者推送该阶段问卷，无需重复推送");
            }
            push.setStage(stCode);
        }
        push.setPatientId(patientId); push.setStatus("PUSHED"); push.setReminded(false); push.setPushedAt(LocalDateTime.now());
        push.setAutoPushed(auto);
        logService.log(auto ? "SURVEY_AUTO_PUSH" : "SURVEY_PUSH", "患者:" + p.getName(), auto ? "随访完成后自动推送满意度问卷" + (stCode == null ? "" : "（" + stCode + "）") : "推送满意度问卷" + (stCode == null ? "" : "（" + stCode + "）"));
        return pushRepo.save(push);
    }
    /** 随访提交后，若开启自动推送且该时点阶段问卷开启，则自动推送（已推送/已提交则跳过） */
    public void autoPushAfterFollowup(Long patientId, String timepoint) {
        if (!autoPushEnabled() || timepoint == null) return;
        SurveyStage st = stageRepo.findByCode(timepoint).orElse(null);
        if (st == null || !Boolean.TRUE.equals(st.getEnabled())) return;
        try { push(patientId, timepoint, true); } catch (BizException ignored) { /* 已推送或已提交则跳过 */ }
    }
    public SurveyPush remind(Long pushId) {
        SurveyPush push = pushRepo.findById(pushId).orElseThrow(() -> new BizException("推送记录不存在"));
        if ("SUBMITTED".equals(push.getStatus())) throw new BizException("患者已提交问卷，无需提醒");
        if (Boolean.TRUE.equals(push.getReminded())) throw new BizException("已提醒过 1 次，不可再次提醒");
        push.setReminded(true); push.setRemindedAt(LocalDateTime.now());
        logService.log("SURVEY_REMIND", "推送:" + pushId, "已提醒患者 1 次");
        return pushRepo.save(push);
    }
    @SuppressWarnings("unchecked")
    public SurveyPush submit(Long pushId, Long patientId, List<Map<String, Object>> answers) {
        SurveyPush push = pushRepo.findById(pushId).orElseThrow(() -> new BizException("问卷不存在"));
        if (!patientId.equals(push.getPatientId())) throw new BizException(403, "无权限");
        if ("SUBMITTED".equals(push.getStatus())) throw new BizException("问卷已提交，不可修改");
        List<SurveyQuestion> qs = qRepo.findByEnabledTrueOrderBySeqAsc();
        List<Map<String, Object>> stored = new ArrayList<>();
        for (SurveyQuestion q : qs) {
            Map<String, Object> ans = answers == null ? null : answers.stream()
                    .filter(a -> String.valueOf(q.getId()).equals(String.valueOf(a.get("questionId")))).findFirst().orElse(null);
            Map<String, Object> row = new LinkedHashMap<>();
            row.put("questionId", q.getId()); row.put("title", q.getTitle()); row.put("type", q.getType());
            if ("SINGLE".equals(q.getType())) {
                if (ans == null || ans.get("optionId") == null) throw new BizException("请完成第 " + q.getSeq() + " 题：" + q.getTitle());
                SurveyOption opt = oRepo.findById(Long.valueOf(String.valueOf(ans.get("optionId")))).orElse(null);
                if (opt == null || !q.getId().equals(opt.getQuestionId())) throw new BizException("选项无效：" + q.getTitle());
                row.put("optionId", opt.getId()); row.put("label", opt.getLabel()); row.put("score", opt.getScore());
            } else {
                row.put("text", ans == null || ans.get("text") == null ? "" : String.valueOf(ans.get("text")).trim());
            }
            stored.add(row);
        }
        try { push.setAnswers(mapper.writeValueAsString(stored)); } catch (Exception e) { throw new BizException("答案保存失败"); }
        push.setStatus("SUBMITTED"); push.setSubmittedAt(LocalDateTime.now());
        logService.log("SURVEY_SUBMIT", "推送:" + pushId, "患者提交问卷");
        return pushRepo.save(push);
    }
    // ---------- 汇总 ----------
    public Map<String, Object> summary(String fromS, String toS) {
        LocalDateTime from = fromS == null || fromS.isBlank() ? null : LocalDate.parse(fromS).atStartOfDay();
        LocalDateTime to = toS == null || toS.isBlank() ? null : LocalDate.parse(toS).atTime(23, 59, 59);
        List<SurveyPush> submitted = pushRepo.findByStatus("SUBMITTED").stream()
                .filter(p -> p.getSubmittedAt() != null && (from == null || !p.getSubmittedAt().isBefore(from)) && (to == null || !p.getSubmittedAt().isAfter(to)))
                .sorted(Comparator.comparing(SurveyPush::getSubmittedAt)).toList();
        List<SurveyQuestion> qs = qRepo.findAllByOrderBySeqAsc();
        List<Map<String, Object>> perQuestion = new ArrayList<>();
        List<Map<String, Object>> suggestions = new ArrayList<>();
        for (SurveyQuestion q : qs) {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("questionId", q.getId()); m.put("seq", q.getSeq()); m.put("title", q.getTitle()); m.put("type", q.getType());
            if ("SINGLE".equals(q.getType())) {
                List<SurveyOption> opts = oRepo.findByQuestionIdOrderBySeqAsc(q.getId());
                Map<String, Integer> dist = new LinkedHashMap<>();
                for (SurveyOption o : opts) dist.put(o.getLabel(), 0);
                double sum = 0; int cnt = 0;
                for (SurveyPush p : submitted) {
                    for (Map<String, Object> a : parse(p.getAnswers())) {
                        if (answerMatches(q, a) && a.get("score") != null) {
                            sum += Double.parseDouble(String.valueOf(a.get("score"))); cnt++;
                            String label = String.valueOf(a.get("label"));
                            dist.merge(label, 1, Integer::sum);
                        }
                    }
                }
                m.put("avgScore", cnt == 0 ? null : Math.round(sum / cnt * 100) / 100.0);
                m.put("answeredCount", cnt);
                m.put("distribution", dist);
            } else {
                for (SurveyPush p : submitted) {
                    for (Map<String, Object> a : parse(p.getAnswers())) {
                        if (answerMatches(q, a)) {
                            String text = a.get("text") == null ? "" : String.valueOf(a.get("text")).trim();
                            if (!text.isBlank()) {
                                Map<String, Object> s = new LinkedHashMap<>();
                                s.put("content", text); s.put("submittedAt", p.getSubmittedAt());
                                suggestions.add(s);
                            }
                        }
                    }
                }
                m.put("suggestionCount", suggestions.size());
            }
            perQuestion.add(m);
        }
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("submittedCount", submitted.size());
        out.put("from", from == null ? null : from.toLocalDate()); out.put("to", to == null ? null : to.toLocalDate());
        out.put("questions", perQuestion);
        out.put("suggestions", suggestions);
        // 按阶段统计回收数与均分
        List<Map<String, Object>> stageStats = new ArrayList<>();
        List<SurveyStage> stages = stageRepo.findAllByOrderBySortAsc();
        for (SurveyStage st : stages) {
            List<SurveyPush> ps = submitted.stream().filter(p -> st.getCode().equals(p.getStage())).toList();
            stageStats.add(stageStat(st.getCode(), st.getTitle(), ps));
        }
        List<SurveyPush> unstaged = submitted.stream().filter(p -> p.getStage() == null || p.getStage().isBlank()).toList();
        if (!unstaged.isEmpty()) stageStats.add(stageStat(null, "末期总评（未分阶段）", unstaged));
        out.put("stageStats", stageStats);
        out.put("stages", stages);
        out.put("autoPush", autoPushEnabled());
        return out;
    }
    private Map<String, Object> stageStat(String code, String title, List<SurveyPush> ps) {
        double sum = 0; int cnt = 0;
        for (SurveyPush p : ps) for (Map<String, Object> a : parse(p.getAnswers())) {
            if (a.get("score") != null) { sum += Double.parseDouble(String.valueOf(a.get("score"))); cnt++; }
        }
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("code", code); m.put("title", title); m.put("submittedCount", ps.size());
        m.put("avgScore", cnt == 0 ? null : Math.round(sum / cnt * 100) / 100.0);
        return m;
    }
    private List<Map<String, Object>> parse(String json) {
        if (json == null || json.isBlank()) return List.of();
        try { return mapper.readValue(json, new TypeReference<List<Map<String, Object>>>() {}); } catch (Exception e) { return List.of(); }
    }
    // ---------- 个人康复报告 ----------
    public Map<String, Object> report(Long patientId) {
        Patient p = patientRepo.findById(patientId).orElseThrow(() -> new BizException("患者不存在"));
        SurgeryInfo s = surgeryRepo.findByPatientId(patientId).orElse(null);
        List<FollowupPlan> plans = planRepo.findByPatientIdOrderByPlanDateAsc(patientId);
        List<FollowupRecord> records = recordRepo.findByPatientIdOrderByCreatedAtAsc(patientId);
        List<WarningRecord> warnings = warningRepo.findByPatientId(patientId);
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("patientId", p.getId()); out.put("patientName", p.getName()); out.put("inpatientNo", p.getInpatientNo());
        out.put("stomaType", s == null ? null : s.getStomaType());
        out.put("dischargeDate", s == null ? null : s.getDischargeDate());
        out.put("generatedAt", LocalDateTime.now());
        out.put("disclaimer", DISCLAIMER);
        // 1. 5 次随访按时完成率
        Map<String, Object> fu = new LinkedHashMap<>();
        if (plans.isEmpty()) {
            fu.put("insufficient", true); fu.put("note", "数据不足：尚未生成随访计划");
        } else {
            long done = plans.stream().filter(pl -> "DONE".equals(pl.getStatus())).count();
            long onTime = plans.stream().filter(pl -> "DONE".equals(pl.getStatus()) && !Boolean.TRUE.equals(pl.getMakeup())).count();
            fu.put("total", plans.size()); fu.put("done", done); fu.put("onTime", onTime);
            fu.put("onTimeRate", Math.round(onTime * 1000.0 / plans.size()) / 10.0);
            fu.put("insufficient", false);
            List<Map<String, Object>> items = new ArrayList<>();
            for (FollowupPlan pl : plans) {
                Map<String, Object> m = new LinkedHashMap<>();
                m.put("timepoint", pl.getTimepoint()); m.put("planDate", pl.getPlanDate()); m.put("status", pl.getStatus());
                m.put("actualDate", pl.getActualDate()); m.put("makeup", Boolean.TRUE.equals(pl.getMakeup()));
                items.add(m);
            }
            fu.put("items", items);
        }
        out.put("followup", fu);
        // 2. 量表总分与维度趋势
        List<Map<String, Object>> trend = new ArrayList<>();
        Map<String, List<Map<String, Object>>> dimTrend = new LinkedHashMap<>();
        for (FollowupRecord r : records) {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("timepoint", r.getTimepoint()); m.put("totalScore", r.getTotalScore()); m.put("maxScore", r.getMaxScore());
            m.put("masteryRate", r.getMasteryRate()); m.put("level", r.getLevel()); m.put("actualDate", r.getActualDate());
            trend.add(m);
            Map<String, int[]> dims = new LinkedHashMap<>();
            for (Map<String, Object> a : parse(r.getAnswers())) {
                String dim = a.get("dimension") == null ? "其他" : String.valueOf(a.get("dimension"));
                int sc = a.get("score") == null ? 0 : Integer.parseInt(String.valueOf(a.get("score")));
                int[] agg = dims.computeIfAbsent(dim, k -> new int[2]);
                agg[0] += sc; agg[1] += 2;
            }
            if (!dims.isEmpty()) {
                Map<String, Object> dm = new LinkedHashMap<>();
                for (Map.Entry<String, int[]> e : dims.entrySet())
                    dm.put(e.getKey(), Math.round(e.getValue()[0] * 1000.0 / e.getValue()[1]) / 10.0);
                Map<String, Object> row = new LinkedHashMap<>();
                row.put("timepoint", r.getTimepoint()); row.put("dimensions", dm);
                dimTrend.computeIfAbsent("rows", k -> new ArrayList<>()).add(row);
            }
        }
        Map<String, Object> scale = new LinkedHashMap<>();
        if (trend.isEmpty()) { scale.put("insufficient", true); scale.put("note", "数据不足：尚无已完成的随访量表记录"); scale.put("items", List.of()); }
        else { scale.put("insufficient", false); scale.put("items", trend); }
        scale.put("dimensionTrend", dimTrend.getOrDefault("rows", List.of()));
        out.put("scale", scale);
        // 3. 预警
        Map<String, Object> warn = new LinkedHashMap<>();
        warn.put("count", warnings.size());
        warn.put("handled", warnings.stream().filter(w -> "HANDLED".equals(w.getStatus())).count());
        warn.put("items", warnings.stream().map(w -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("reason", w.getReason()); m.put("status", w.getStatus()); m.put("createdAt", w.getCreatedAt()); m.put("result", w.getResult());
            return m;
        }).toList());
        out.put("warning", warn);
        // 4. 满意度均分
        Map<String, Object> sat = new LinkedHashMap<>();
        SurveyPush push = pushRepo.findByPatientIdOrderByIdDesc(patientId).stream().filter(x -> "SUBMITTED".equals(x.getStatus())).findFirst().orElse(null);
        if (push == null) {
            sat.put("insufficient", true); sat.put("note", "数据不足：尚未提交满意度问卷");
        } else {
            double sum = 0; int cnt = 0;
            for (Map<String, Object> a : parse(push.getAnswers())) {
                if (a.get("score") != null) { sum += Double.parseDouble(String.valueOf(a.get("score"))); cnt++; }
            }
            if (cnt == 0) { sat.put("insufficient", true); sat.put("note", "数据不足：问卷无评分数据"); }
            else { sat.put("insufficient", false); sat.put("avgScore", Math.round(sum / cnt * 100) / 100.0); sat.put("maxScore", 5); sat.put("submittedAt", push.getSubmittedAt()); }
        }
        out.put("satisfaction", sat);
        // 5. 护理建议（仅数据结论与护理建议，不含诊断）
        List<String> advice = new ArrayList<>();
        advice.add("请按随访计划完成出院后 7 天、1 个月、3 个月、6 个月的随访评估，并按时复查。");
        advice.add("日常注意造口周围皮肤清洁干燥，底盘裁剪较造口大 1～2mm，发现渗漏及时更换。");
        if (fu.get("onTimeRate") != null && ((Number) fu.get("onTimeRate")).doubleValue() < 80)
            advice.add("存在随访逾期或补录情况，建议设置提醒，尽量按计划日期完成随访。");
        if (!trend.isEmpty()) {
            Map<String, Object> last = trend.get(trend.size() - 1);
            double rate = ((Number) last.get("masteryRate")).doubleValue();
            if (rate < 0.6) advice.add("最近一次量表掌握率偏低（" + Math.round(rate * 100) + "%），建议联系造口治疗师进行一对一护理复训。");
            else if (rate < 0.8) advice.add("最近一次量表掌握率一般（" + Math.round(rate * 100) + "%），建议加强造口护理与饮食知识学习。");
        }
        if (!warnings.isEmpty()) advice.add("随访中曾触发预警 " + warnings.size() + " 次，请留意相关症状变化，如再次出现请及时联系医护人员。");
        if (sat.get("avgScore") != null && ((Number) sat.get("avgScore")).doubleValue() < 3)
            advice.add("您对随访服务的评价偏低，建议与主管医护沟通您的需求，我们将持续改进。");
        out.put("advice", advice);
        logService.log("VIEW_REPORT", "患者:" + p.getName(), "查看康复报告");
        return out;
    }
}
