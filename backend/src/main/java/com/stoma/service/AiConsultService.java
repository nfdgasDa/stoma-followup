package com.stoma.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.stoma.common.BizException;
import com.stoma.config.AuthContext;
import com.stoma.entity.*;
import com.stoma.repo.*;
import org.springframework.stereotype.Service;
import java.net.URI;
import java.net.http.*;
import java.time.*;
import java.util.*;
import java.util.stream.Collectors;

@Service
public class AiConsultService {
    private final AiKnowledgeRepo knowledgeRepo;
    private final AiConfigRepo configRepo;
    private final QaRecordRepo qaRepo;
    private final TicketRepo ticketRepo;
    private final PatientRepo patientRepo;
    private final LogService logService;
    private final ObjectMapper mapper = new ObjectMapper();
    private static final String DEFAULT_PROMPT = "你是造口患者居家护理助手。仅依据提供的知识片段回答，不得编造；若知识片段不足以回答，请说明暂无依据并建议申请人工咨询；不得给出诊断结论；涉及用药请提示遵医嘱。回答控制在200字内，语气通俗。";
    private static final String DEFAULT_WORDS = "大出血,晕厥,剧烈腹痛,造口发黑,停止排气排便,轻生念头,休克,呕血,造口脱垂,呼吸困难";
    public AiConsultService(AiKnowledgeRepo knowledgeRepo, AiConfigRepo configRepo, QaRecordRepo qaRepo, TicketRepo ticketRepo,
                            PatientRepo patientRepo, LogService logService) {
        this.knowledgeRepo = knowledgeRepo; this.configRepo = configRepo; this.qaRepo = qaRepo; this.ticketRepo = ticketRepo;
        this.patientRepo = patientRepo; this.logService = logService;
    }
    public AiConfig config() {
        AiConfig c = configRepo.findById(1L).orElseGet(() -> {
            AiConfig n = new AiConfig(); n.setId(1L); n.setPromptTemplate(DEFAULT_PROMPT); n.setEmergencyWords(DEFAULT_WORDS);
            n.setMockEnabled(true); n.setModel("qwen-plus"); n.setUpdatedAt(LocalDateTime.now());
            return configRepo.save(n);
        });
        return c;
    }
    public AiConfig saveConfig(AiConfig in) {
        AiConfig c = config();
        if (in.getPromptTemplate() != null) c.setPromptTemplate(in.getPromptTemplate());
        if (in.getEmergencyWords() != null) c.setEmergencyWords(in.getEmergencyWords());
        if (in.getMockEnabled() != null) c.setMockEnabled(in.getMockEnabled());
        if (in.getModel() != null) c.setModel(in.getModel());
        if (in.getApiKey() != null) c.setApiKey(in.getApiKey());
        c.setUpdatedAt(LocalDateTime.now());
        logService.log("UPDATE_AI_CONFIG", "急症词/提示词配置", "已保存并立即生效");
        return configRepo.save(c);
    }
    public Map<String, Object> ask(String question, boolean patientFlag) {
        if (question == null || question.isBlank()) throw new BizException("问题不能为空");
        AiConfig cfg = config();
        String q = question.trim();
        Map<String, Object> out = new LinkedHashMap<>();
        QaRecord rec = new QaRecord();
        rec.setQuestion(q); rec.setCreatedAt(LocalDateTime.now()); rec.setTransferred(false);
        boolean emergency = hitEmergency(q, cfg.getEmergencyWords());
        if (emergency) {
            rec.setEmergencyHit(true); rec.setAnswered(true);
            rec.setAnswer("请立即就医或联系您的医护人员");
            rec.setMatchedTitles("");
            qaRepo.save(rec);
            out.put("answer", rec.getAnswer()); out.put("emergencyHit", true); out.put("needHuman", true);
            out.put("needHumanLabel", "申请人工服务"); out.put("sources", List.of());
            return out;
        }
        rec.setEmergencyHit(false);
        List<AiKnowledge> hits = retrieve(q);
        if (hits.isEmpty()) {
            rec.setAnswered(false); rec.setTransferred(true);
            rec.setAnswer("暂未找到依据，请申请人工咨询");
            rec.setMatchedTitles("");
            qaRepo.save(rec);
            out.put("answer", rec.getAnswer()); out.put("emergencyHit", false); out.put("needHuman", true);
            out.put("needHumanLabel", "申请人工咨询"); out.put("sources", List.of()); out.put("noBasis", true);
            return out;
        }
        String titles = hits.stream().map(AiKnowledge::getTitle).collect(Collectors.joining("|"));
        String answer = generate(cfg, q, hits);
        boolean degraded = answer == null;
        if (degraded) answer = "智能答复暂时不可用，请稍后重试或申请人工咨询";
        rec.setAnswer(answer); rec.setMatchedTitles(titles); rec.setAnswered(!degraded);
        rec.setTransferred(degraded || "暂未找到依据，请申请人工咨询".equals(answer));
        qaRepo.save(rec);
        out.put("answer", answer); out.put("emergencyHit", false); out.put("needHuman", degraded);
        out.put("needHumanLabel", "申请人工咨询"); out.put("degraded", degraded);
        out.put("mock", Boolean.TRUE.equals(cfg.getMockEnabled()) || cfg.getApiKey() == null || cfg.getApiKey().isBlank());
        out.put("sources", hits.stream().map(k -> {
            Map<String, Object> s = new LinkedHashMap<>();
            s.put("id", k.getId()); s.put("title", k.getTitle()); s.put("source", k.getSource()); s.put("updatedAt", k.getUpdatedAt());
            return s;
        }).toList());
        return out;
    }
    private boolean hitEmergency(String q, String words) {
        if (words == null || words.isBlank()) return false;
        for (String w : words.split("[,，\\s]+")) {
            if (!w.isBlank() && q.contains(w.trim())) return true;
        }
        return false;
    }
    private List<AiKnowledge> retrieve(String q) {
        List<AiKnowledge> published = knowledgeRepo.findByStatus("PUBLISHED");
        if (published.isEmpty()) return List.of();
        String qq = q.replaceAll("[\\s，。？！,.?!、；;：:]", "");
        Set<String> grams = new HashSet<>();
        for (int i = 0; i + 2 <= qq.length(); i++) grams.add(qq.substring(i, i + 2));
        List<Map.Entry<AiKnowledge, Integer>> scored = new ArrayList<>();
        for (AiKnowledge k : published) {
            String text = (k.getTitle() == null ? "" : k.getTitle()) + (k.getContent() == null ? "" : k.getContent());
            int sc = 0;
            for (String g : grams) if (text.contains(g)) sc++;
            if (k.getTitle() != null && qq.length() >= 2) {
                for (int i = 0; i + 2 <= k.getTitle().length(); i++) if (qq.contains(k.getTitle().substring(i, i + 2))) sc++;
            }
            if (sc > 0) scored.add(Map.entry(k, sc));
        }
        scored.sort((a, b) -> Integer.compare(b.getValue(), a.getValue()));
        return scored.stream().limit(3).map(Map.Entry::getKey).toList();
    }
    private String generate(AiConfig cfg, String q, List<AiKnowledge> hits) {
        if (Boolean.TRUE.equals(cfg.getMockEnabled()) || cfg.getApiKey() == null || cfg.getApiKey().isBlank()) return mock(q, hits);
        String ctx = hits.stream().map(k -> "【" + k.getTitle() + "】" + k.getContent()).collect(Collectors.joining("\n"));
        String prompt = (cfg.getPromptTemplate() == null ? DEFAULT_PROMPT : cfg.getPromptTemplate()) + "\n知识片段：\n" + ctx + "\n患者问题：" + q;
        for (int attempt = 0; attempt < 2; attempt++) {
            try {
                String url = "https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions";
                Map<String, Object> body = Map.of("model", cfg.getModel() == null ? "qwen-plus" : cfg.getModel(),
                        "messages", List.of(Map.of("role", "user", "content", prompt)), "temperature", 0.2);
                HttpRequest req = HttpRequest.newBuilder(URI.create(url)).timeout(Duration.ofSeconds(3))
                        .header("Content-Type", "application/json").header("Authorization", "Bearer " + cfg.getApiKey())
                        .POST(HttpRequest.BodyPublishers.ofString(mapper.writeValueAsString(body))).build();
                HttpResponse<String> res = HttpClient.newHttpClient().send(req, HttpResponse.BodyHandlers.ofString());
                if (res.statusCode() == 200) {
                    var root = mapper.readTree(res.body());
                    String txt = root.path("choices").path(0).path("message").path("content").asText("");
                    if (!txt.isBlank()) return txt;
                }
            } catch (Exception ignored) { }
        }
        return null;
    }
    private String mock(String q, List<AiKnowledge> hits) {
        StringBuilder sb = new StringBuilder();
        for (AiKnowledge k : hits) {
            String content = k.getContent() == null ? "" : k.getContent().replaceAll("\\s+", " ").trim();
            if (content.length() > 140) content = content.substring(0, 140) + "…";
            sb.append("根据《").append(k.getTitle()).append("》：").append(content).append("\n");
        }
        sb.append("以上内容仅供参考，不能替代医生诊断；如症状加重或持续不缓解，请及时联系您的医护人员或就近就医。");
        return sb.toString();
    }
    // ---- 工单 ----
    public Ticket createTicket(Long patientId, String type, String description, String emergencyHint) {
        if (type == null || type.isBlank()) throw new BizException("问题类型必选");
        if (description == null || description.isBlank()) throw new BizException("问题描述必填");
        Patient p = patientRepo.findById(patientId).orElseThrow(() -> new BizException("患者档案不存在"));
        boolean emergency = "1".equals(emergencyHint) || "true".equalsIgnoreCase(emergencyHint) || "EMERGENCY".equalsIgnoreCase(emergencyHint);
        if (!emergency && hitEmergency(description, config().getEmergencyWords())) emergency = true;
        LocalDateTime now = LocalDateTime.now();
        Ticket t = new Ticket();
        t.setTicketNo("T" + now.format(java.time.format.DateTimeFormatter.ofPattern("yyyyMMddHHmmss")) + String.format("%02d", new Random().nextInt(100)));
        t.setPatientId(patientId); t.setDoctorId(p.getDoctorId()); t.setType(type); t.setDescription(description);
        t.setStatus("PENDING"); t.setEmergency(emergency);
        t.setDueAt(addBusinessHours(now, emergency ? 2 : 24));
        t.setSupervisorNotified(false); t.setCreatedAt(now);
        Ticket saved = ticketRepo.save(t);
        logService.log("CREATE_TICKET", "工单:" + saved.getTicketNo() + (emergency ? "（急症）" : ""), "已生成并提醒主管医护");
        return saved;
    }
    public void refreshTimeouts() {
        LocalDateTime now = LocalDateTime.now();
        for (Ticket t : ticketRepo.findByStatus("PENDING")) {
            if (t.getDueAt() != null && now.isAfter(t.getDueAt())) {
                t.setStatus("TIMEOUT"); t.setSupervisorNotified(true);
                ticketRepo.save(t);
                logService.log("TICKET_TIMEOUT", "工单:" + t.getTicketNo(), "已超时，提醒科室负责人");
            }
        }
    }
    public Ticket reply(Long id, String reply) {
        if (reply == null || reply.isBlank()) throw new BizException("回复内容必填");
        Ticket t = ticketRepo.findById(id).orElseThrow(() -> new BizException("工单不存在"));
        if ("REPLIED".equals(t.getStatus())) throw new BizException("工单已回复");
        t.setReply(reply); t.setStatus("REPLIED"); t.setRepliedBy(AuthContext.require().getId()); t.setRepliedAt(LocalDateTime.now());
        logService.log("REPLY_TICKET", "工单:" + t.getTicketNo(), "已回复");
        return ticketRepo.save(t);
    }
    public static LocalDateTime addBusinessHours(LocalDateTime from, int hours) {
        LocalDateTime t = from; int left = hours;
        while (left > 0) {
            t = t.plusHours(1);
            DayOfWeek d = t.getDayOfWeek();
            boolean holiday = t.toLocalDate().equals(LocalDate.of(2027, 1, 1)) || t.toLocalDate().equals(LocalDate.of(2027, 1, 2)) || t.toLocalDate().equals(LocalDate.of(2027, 1, 3));
            boolean business = d != DayOfWeek.SATURDAY && d != DayOfWeek.SUNDAY && !holiday && t.getHour() >= 8 && t.getHour() < 18;
            if (business) left--;
        }
        return t;
    }
}
