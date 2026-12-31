package com.stoma.controller;

import com.stoma.common.ApiResult;
import com.stoma.common.BizException;
import com.stoma.config.AuthContext;
import com.stoma.entity.*;
import com.stoma.repo.*;
import com.stoma.service.EduService;
import com.stoma.service.LogService;
import com.stoma.service.PermissionService;
import com.stoma.service.PatientService;
import org.springframework.web.bind.annotation.*;
import java.util.*;

@RestController
public class EduController {
    private final EduService eduService;
    private final EduArticleRepo articleRepo;
    private final EduReadRepo readRepo;
    private final DischargeEduRepo dischargeRepo;
    private final PatientRepo patientRepo;
    private final PatientService patientService;
    private final LogService logService;
    private final EduPushRepo pushRepo;
    public EduController(EduService eduService, EduArticleRepo articleRepo, EduReadRepo readRepo, DischargeEduRepo dischargeRepo,
                         PatientRepo patientRepo, PatientService patientService, LogService logService, PermissionService permService,
                         EduPushRepo pushRepo) {
        this.eduService = eduService; this.articleRepo = articleRepo; this.readRepo = readRepo; this.dischargeRepo = dischargeRepo;
        this.patientRepo = patientRepo; this.patientService = patientService; this.logService = logService; this.permService = permService;
        this.pushRepo = pushRepo;
    }
    private final PermissionService permService;
    private void requireHead() { permService.require("edu:manage"); }
    private Patient me() {
        SysUser u = AuthContext.require();
        return patientRepo.findAll().stream().filter(p -> u.getId().equals(p.getUserId())).findFirst().orElseThrow(() -> new BizException("患者档案不存在"));
    }
    // ---- 管理端 ----
    @GetMapping("/api/edu/articles")
    public ApiResult<List<Map<String, Object>>> list(@RequestParam(required = false) String status, @RequestParam(required = false) String keyword) {
        List<EduArticle> all = articleRepo.findAll();
        List<Map<String, Object>> out = new ArrayList<>();
        all.stream().filter(a -> status == null || status.isBlank() || status.equals(a.getStatus()))
           .filter(a -> keyword == null || keyword.isBlank() || (a.getTitle() != null && a.getTitle().contains(keyword)))
           .sorted(Comparator.comparing((EduArticle a) -> Boolean.TRUE.equals(a.getPinned())).reversed().thenComparing(EduArticle::getId, Comparator.reverseOrder()))
           .forEach(a -> { Map<String, Object> m = new LinkedHashMap<>(); m.put("article", a); m.put("readCount", readRepo.countByArticleId(a.getId())); m.put("pushCount", pushRepo.countByArticleId(a.getId())); out.add(m); });
        return ApiResult.ok(out);
    }
    @PostMapping("/api/edu/articles")
    public ApiResult<EduArticle> create(@RequestBody EduArticle in) { requireHead(); return ApiResult.ok(eduService.save(in)); }
    @PutMapping("/api/edu/articles/{id}")
    public ApiResult<EduArticle> update(@PathVariable Long id, @RequestBody EduArticle in) { requireHead(); return ApiResult.ok(eduService.update(id, in)); }
    @PostMapping("/api/edu/articles/{id}/publish")
    public ApiResult<EduArticle> publish(@PathVariable Long id) { requireHead(); return ApiResult.ok(eduService.publish(id)); }
    @PostMapping("/api/edu/articles/{id}/offline")
    public ApiResult<EduArticle> offline(@PathVariable Long id) { requireHead(); return ApiResult.ok(eduService.offline(id)); }
    @PostMapping("/api/edu/articles/{id}/pin")
    public ApiResult<EduArticle> pin(@PathVariable Long id) { requireHead(); return ApiResult.ok(eduService.pin(id)); }
    @DeleteMapping("/api/edu/articles/{id}")
    public ApiResult<Void> delete(@PathVariable Long id) { requireHead(); eduService.delete(id); return ApiResult.ok(); }
    /** 向指定患者（或全部在管患者）推送已发布宣教文章 */
    @PostMapping("/api/edu/articles/{id}/push")
    @SuppressWarnings("unchecked")
    public ApiResult<Map<String, Object>> push(@PathVariable Long id, @RequestBody Map<String, Object> body) {
        requireHead();
        EduArticle a = articleRepo.findById(id).orElseThrow(() -> new BizException("文章不存在"));
        if (!"PUBLISHED".equals(a.getStatus())) throw new BizException("仅已发布的文章可推送，请先发布");
        List<Patient> all = patientRepo.findAll().stream().filter(p -> "ACTIVE".equals(p.getStatus())).toList();
        List<Long> ids = new ArrayList<>();
        if (body.get("patientIds") instanceof List<?> l && !l.isEmpty()) {
            for (Object o : l) ids.add(Long.valueOf(String.valueOf(o)));
        } else {
            for (Patient p : all) ids.add(p.getId());
        }
        if (ids.isEmpty()) throw new BizException("请选择要推送的患者");
        int pushed = 0;
        for (Long pid : ids) {
            if (patientRepo.findById(pid).isEmpty()) throw new BizException("患者不存在：" + pid);
            if (pushRepo.existsByArticleIdAndPatientId(id, pid)) continue;
            EduPush ep = new EduPush();
            ep.setArticleId(id); ep.setPatientId(pid); ep.setPushedBy(AuthContext.require().getId()); ep.setPushedAt(java.time.LocalDateTime.now());
            pushRepo.save(ep); pushed++;
        }
        logService.log("EDU_PUSH", "宣教文章:" + a.getTitle(), "推送" + pushed + "人");
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("pushed", pushed); m.put("pushCount", pushRepo.countByArticleId(id));
        return ApiResult.ok(m);
    }
    @GetMapping("/api/edu/articles/{id}/pushes")
    public ApiResult<List<Map<String, Object>>> pushes(@PathVariable Long id) {
        SysUser u = AuthContext.require();
        if (!"HEAD".equals(u.getRole()) && !"DOCTOR".equals(u.getRole())) throw new BizException(403, "无权限");
        Map<Long, String> names = new HashMap<>();
        for (Patient p : patientRepo.findAll()) names.put(p.getId(), p.getName());
        List<Map<String, Object>> out = new ArrayList<>();
        for (EduPush ep : pushRepo.findByArticleId(id)) {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", ep.getId()); m.put("patientId", ep.getPatientId()); m.put("patientName", names.get(ep.getPatientId()));
            m.put("pushedAt", ep.getPushedAt());
            out.add(m);
        }
        return ApiResult.ok(out);
    }
    // ---- 患者端 ----
    @GetMapping("/api/patient/edu/articles")
    public ApiResult<List<Map<String, Object>>> patientList() {
        Patient p = me();
        List<Map<String, Object>> out = new ArrayList<>();
        for (EduArticle a : eduService.patientList()) {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", a.getId()); m.put("title", a.getTitle()); m.put("category", a.getCategory());
            m.put("source", a.getSource()); m.put("pinned", a.getPinned()); m.put("publishedAt", a.getPublishedAt());
            m.put("read", readRepo.findByArticleIdAndPatientId(a.getId(), p.getId()).isPresent());
            out.add(m);
        }
        return ApiResult.ok(out);
    }
    @GetMapping("/api/patient/edu/articles/{id}")
    public ApiResult<Map<String, Object>> patientDetail(@PathVariable Long id) {
        Patient p = me();
        EduArticle a = eduService.patientDetail(id, p.getId());
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("article", a);
        m.put("readAt", readRepo.findByArticleIdAndPatientId(id, p.getId()).map(EduRead::getReadAt).orElse(null));
        return ApiResult.ok(m);
    }
    // ---- 出院宣教 ----
    @PostMapping("/api/patients/{pid}/discharge-edu")
    public ApiResult<DischargeEdu> addDischarge(@PathVariable Long pid, @RequestBody DischargeEdu in) {
        String role = AuthContext.require().getRole();
        if (!"HEAD".equals(role) && !"DOCTOR".equals(role)) throw new BizException(403, "无权限：仅医护可记录出院宣教");
        Patient p = patientRepo.findById(pid).orElseThrow(() -> new BizException("患者不存在"));
        patientService.checkScope(p);
        return ApiResult.ok(eduService.addDischarge(pid, in));
    }
    @GetMapping("/api/patients/{pid}/discharge-edu")
    public ApiResult<List<DischargeEdu>> dischargeList(@PathVariable Long pid) {
        Patient p = patientRepo.findById(pid).orElseThrow(() -> new BizException("患者不存在"));
        patientService.checkScope(p);
        return ApiResult.ok(eduService.dischargeList(pid));
    }
    @GetMapping("/api/discharge-edu/todos")
    public ApiResult<List<DischargeEdu>> todos() {
        SysUser u = AuthContext.require();
        List<DischargeEdu> all = eduService.reteachTodos();
        if ("HEAD".equals(u.getRole())) return ApiResult.ok(all);
        List<DischargeEdu> mine = new ArrayList<>();
        for (DischargeEdu d : all) {
            Patient p = patientRepo.findById(d.getPatientId()).orElse(null);
            if (p != null && u.getId().equals(p.getDoctorId())) mine.add(d);
        }
        return ApiResult.ok(mine);
    }
    @PostMapping("/api/discharge-edu/{id}/finish")
    public ApiResult<DischargeEdu> finish(@PathVariable Long id) {
        DischargeEdu d = dischargeRepo.findById(id).orElseThrow(() -> new BizException("记录不存在"));
        Patient p = patientRepo.findById(d.getPatientId()).orElseThrow(() -> new BizException("患者不存在"));
        patientService.checkScope(p);
        return ApiResult.ok(eduService.finishRecheck(id));
    }
}
