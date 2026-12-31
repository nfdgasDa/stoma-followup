package com.stoma.controller;

import com.stoma.common.ApiResult;
import com.stoma.common.BizException;
import com.stoma.config.AuthContext;
import com.stoma.entity.*;
import com.stoma.repo.*;
import com.stoma.service.*;
import com.stoma.service.PermissionService;
import org.springframework.web.bind.annotation.*;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.*;

@RestController
public class AiController {
    private final AiConsultService ai;
    private final AiKnowledgeRepo knowledgeRepo;
    private final QaRecordRepo qaRepo;
    private final TicketRepo ticketRepo;
    private final PatientRepo patientRepo;
    private final FollowupRecordRepo recordRepo;
    private final LogService logService;
    public AiController(AiConsultService ai, AiKnowledgeRepo knowledgeRepo, QaRecordRepo qaRepo, TicketRepo ticketRepo,
                        PatientRepo patientRepo, FollowupRecordRepo recordRepo, LogService logService, PermissionService permService) {
        this.ai = ai; this.knowledgeRepo = knowledgeRepo; this.qaRepo = qaRepo; this.ticketRepo = ticketRepo;
        this.patientRepo = patientRepo; this.recordRepo = recordRepo; this.logService = logService; this.permService = permService;
    }
    private final PermissionService permService;
    private void requireHead() { permService.require("ai:manage"); }
    private Patient me() {
        SysUser u = AuthContext.require();
        return patientRepo.findAll().stream().filter(p -> u.getId().equals(p.getUserId())).findFirst().orElseThrow(() -> new BizException("患者档案不存在"));
    }
    // ---- 配置 ----
    @GetMapping("/api/ai/config")
    public ApiResult<Map<String, Object>> config() {
        requireHead();
        AiConfig c = ai.config();
        long published = knowledgeRepo.findByStatus("PUBLISHED").size();
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("promptTemplate", c.getPromptTemplate()); m.put("emergencyWords", c.getEmergencyWords());
        m.put("mockEnabled", c.getMockEnabled()); m.put("model", c.getModel());
        m.put("apiKeySet", c.getApiKey() != null && !c.getApiKey().isBlank());
        m.put("publishedKnowledgeCount", published); m.put("knowledgeEnough", published >= 10);
        m.put("warning", published < 10 ? "已发布知识不足 10 篇，请补充知识库" : null);
        return ApiResult.ok(m);
    }
    @PutMapping("/api/ai/config")
    public ApiResult<Map<String, Object>> saveConfig(@RequestBody Map<String, Object> body) {
        requireHead();
        AiConfig in = new AiConfig();
        if (body.get("promptTemplate") != null) in.setPromptTemplate(String.valueOf(body.get("promptTemplate")));
        if (body.get("emergencyWords") != null) in.setEmergencyWords(String.valueOf(body.get("emergencyWords")));
        if (body.get("mockEnabled") != null) in.setMockEnabled(Boolean.valueOf(String.valueOf(body.get("mockEnabled"))));
        if (body.get("model") != null) in.setModel(String.valueOf(body.get("model")));
        if (body.get("apiKey") != null && !String.valueOf(body.get("apiKey")).isBlank()) in.setApiKey(String.valueOf(body.get("apiKey")));
        ai.saveConfig(in);
        return config();
    }
    // ---- 知识库 ----
    @GetMapping("/api/ai/knowledge")
    public ApiResult<List<AiKnowledge>> knowledge(@RequestParam(required = false) String status) {
        List<AiKnowledge> all = knowledgeRepo.findAll();
        return ApiResult.ok(all.stream().filter(k -> status == null || status.isBlank() || status.equals(k.getStatus()))
                .sorted(Comparator.comparing(AiKnowledge::getId, Comparator.reverseOrder())).toList());
    }
    @PostMapping("/api/ai/knowledge")
    public ApiResult<AiKnowledge> addKnowledge(@RequestBody AiKnowledge in) {
        requireHead();
        if (in.getTitle() == null || in.getTitle().isBlank()) throw new BizException("标题必填");
        if (in.getContent() == null || in.getContent().isBlank()) throw new BizException("正文必填");
        if (in.getSource() == null || in.getSource().isBlank()) throw new BizException("来源必填");
        in.setId(null); in.setCreatedAt(LocalDateTime.now()); in.setUpdatedAt(LocalDateTime.now());
        if (in.getStatus() == null || in.getStatus().isBlank()) in.setStatus("PUBLISHED");
        logService.log("CREATE", "AI知识:" + in.getTitle(), "成功");
        return ApiResult.ok(knowledgeRepo.save(in));
    }
    @PutMapping("/api/ai/knowledge/{id}")
    public ApiResult<AiKnowledge> updateKnowledge(@PathVariable Long id, @RequestBody AiKnowledge in) {
        requireHead();
        AiKnowledge k = knowledgeRepo.findById(id).orElseThrow(() -> new BizException("知识不存在"));
        if (in.getTitle() != null) k.setTitle(in.getTitle());
        if (in.getContent() != null) k.setContent(in.getContent());
        if (in.getSource() != null) k.setSource(in.getSource());
        if (in.getStatus() != null && !in.getStatus().isBlank()) k.setStatus(in.getStatus());
        k.setUpdatedAt(LocalDateTime.now());
        logService.log("UPDATE", "AI知识:" + k.getTitle(), "成功");
        return ApiResult.ok(knowledgeRepo.save(k));
    }
    @DeleteMapping("/api/ai/knowledge/{id}")
    public ApiResult<Void> deleteKnowledge(@PathVariable Long id) {
        requireHead();
        AiKnowledge k = knowledgeRepo.findById(id).orElseThrow(() -> new BizException("知识不存在"));
        logService.log("DELETE", "AI知识:" + k.getTitle(), "成功");
        knowledgeRepo.delete(k);
        return ApiResult.ok();
    }
    // ---- 患者自助问答 ----
    @PostMapping("/api/patient/ai/ask")
    public ApiResult<Map<String, Object>> ask(@RequestBody Map<String, Object> body) {
        me();
        return ApiResult.ok(ai.ask(body.get("question") == null ? null : String.valueOf(body.get("question")), true));
    }
    @GetMapping("/api/ai/qa-records")
    public ApiResult<List<QaRecord>> qaRecords(@RequestParam(required = false) String from, @RequestParam(required = false) String to,
                                               @RequestParam(required = false) String type) {
        requireHead();
        LocalDateTime f = from == null || from.isBlank() ? null : LocalDate.parse(from).atStartOfDay();
        LocalDateTime t = to == null || to.isBlank() ? null : LocalDate.parse(to).atTime(23, 59, 59);
        List<QaRecord> list = qaRepo.search(f, t);
        if (type != null && !type.isBlank()) {
            list = list.stream().filter(r -> {
                switch (type) {
                    case "EMERGENCY": return Boolean.TRUE.equals(r.getEmergencyHit());
                    case "NO_BASIS": return Boolean.FALSE.equals(r.getAnswered()) && !Boolean.TRUE.equals(r.getEmergencyHit());
                    case "TRANSFER": return Boolean.TRUE.equals(r.getTransferred());
                    case "NORMAL": return Boolean.TRUE.equals(r.getAnswered()) && !Boolean.TRUE.equals(r.getEmergencyHit());
                    default: return true;
                }
            }).toList();
        }
        return ApiResult.ok(list);
    }
    // ---- 患者工单 ----
    @PostMapping("/api/patient/tickets")
    public ApiResult<Ticket> createTicket(@RequestBody Map<String, Object> body) {
        Patient p = me();
        Object em = body.get("emergency");
        Ticket t = ai.createTicket(p.getId(), body.get("type") == null ? null : String.valueOf(body.get("type")),
                body.get("description") == null ? null : String.valueOf(body.get("description")), em == null ? null : String.valueOf(em));
        return ApiResult.ok(t);
    }
    @GetMapping("/api/patient/tickets")
    public ApiResult<List<Ticket>> myTickets() {
        Patient p = me();
        return ApiResult.ok(ticketRepo.findByPatientIdOrderByCreatedAtDesc(p.getId()));
    }
    // ---- 医护工单 ----
    @GetMapping("/api/tickets")
    public ApiResult<List<Map<String, Object>>> tickets(@RequestParam(required = false) String status) {
        ai.refreshTimeouts();
        SysUser u = AuthContext.require();
        boolean head = "HEAD".equals(u.getRole());
        List<Map<String, Object>> out = new ArrayList<>();
        for (Ticket t : ticketRepo.findAll()) {
            if (status != null && !status.isBlank() && !status.equals(t.getStatus())) continue;
            Patient p = patientRepo.findById(t.getPatientId()).orElse(null);
            if (p == null) continue;
            if (!head && !u.getId().equals(p.getDoctorId())) continue;
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("ticket", t);
            m.put("patientName", p.getName()); m.put("inpatientNo", p.getInpatientNo()); m.put("patientPhone", p.getPhone());
            m.put("recentRecords", recordRepo.findByPatientIdOrderByCreatedAtAsc(p.getId()).stream()
                    .skip(Math.max(0, recordRepo.findByPatientIdOrderByCreatedAtAsc(p.getId()).size() - 3)).toList());
            out.add(m);
        }
        out.sort(Comparator.comparing((Map<String, Object> x) -> !Boolean.TRUE.equals(((Ticket) x.get("ticket")).getEmergency()))
                .thenComparing(x -> ((Ticket) x.get("ticket")).getCreatedAt(), Comparator.reverseOrder()));
        return ApiResult.ok(out);
    }
    @PostMapping("/api/tickets/{id}/reply")
    public ApiResult<Ticket> reply(@PathVariable Long id, @RequestBody Map<String, Object> body) {
        Ticket t = ticketRepo.findById(id).orElseThrow(() -> new BizException("工单不存在"));
        Patient p = patientRepo.findById(t.getPatientId()).orElseThrow(() -> new BizException("患者不存在"));
        SysUser u = AuthContext.require();
        if (!"HEAD".equals(u.getRole()) && !u.getId().equals(p.getDoctorId())) {
            logService.log("AUTH", "越权回复工单:" + id, "拒绝"); throw new BizException(403, "无权限处理该患者工单");
        }
        return ApiResult.ok(ai.reply(id, body.get("reply") == null ? null : String.valueOf(body.get("reply"))));
    }
}
