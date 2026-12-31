package com.stoma.controller;

import com.stoma.common.ApiResult;
import com.stoma.common.BizException;
import com.stoma.config.AuthContext;
import com.stoma.entity.*;
import com.stoma.repo.*;
import com.stoma.service.LogService;
import com.stoma.service.PermissionService;
import org.springframework.web.bind.annotation.*;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.*;

@RestController
public class ActivityController {
    private final ActivityRepo activityRepo;
    private final ActivitySignupRepo signupRepo;
    private final PatientRepo patientRepo;
    private final LogService logService;
    public ActivityController(ActivityRepo activityRepo, ActivitySignupRepo signupRepo, PatientRepo patientRepo, LogService logService, PermissionService permService) {
        this.activityRepo = activityRepo; this.signupRepo = signupRepo; this.patientRepo = patientRepo; this.logService = logService; this.permService = permService;
    }
    private final PermissionService permService;
    private void requireHead() { permService.require("activity:manage"); }
    private void requireStaff() { String r = AuthContext.require().getRole(); if (!"HEAD".equals(r) && !"DOCTOR".equals(r)) throw new BizException(403, "无权限"); }
    private Patient me() {
        SysUser u = AuthContext.require();
        return patientRepo.findAll().stream().filter(p -> u.getId().equals(p.getUserId())).findFirst().orElseThrow(() -> new BizException("患者档案不存在"));
    }
    private Map<String, Object> view(Activity a) {
        long cnt = signupRepo.countByActivityId(a.getId());
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("activity", a); m.put("signedCount", cnt); m.put("remaining", Math.max(0, (a.getQuota() == null ? 0 : a.getQuota()) - cnt));
        return m;
    }
    private void refreshStatus(Activity a) {
        if (!Boolean.TRUE.equals(a.getListed())) return;
        if ("OPEN".equals(a.getStatus()) && a.getStartTime() != null && a.getStartTime().isBefore(LocalDateTime.now())) {
            a.setStatus("FINISHED"); activityRepo.save(a);
        }
    }
    // ---- 管理/医护端 ----
    @GetMapping("/api/activities")
    public ApiResult<List<Map<String, Object>>> list() {
        requireStaff();
        List<Activity> all = new ArrayList<>(activityRepo.findAll());
        all.forEach(this::refreshStatus);
        all.sort(Comparator.comparing(Activity::getStartTime, Comparator.nullsLast(Comparator.reverseOrder())));
        return ApiResult.ok(all.stream().map(this::view).toList());
    }
    @PostMapping("/api/activities")
    public ApiResult<Map<String, Object>> create(@RequestBody Activity in) {
        requireHead();
        if (in.getTitle() == null || in.getTitle().isBlank()) throw new BizException("活动标题必填");
        if (in.getStartTime() == null) throw new BizException("活动时间必填");
        if (in.getStartTime().isBefore(LocalDateTime.now())) throw new BizException("活动时间不能早于当前时间");
        if (in.getLocation() == null || in.getLocation().isBlank()) throw new BizException("活动地点必填");
        if (in.getQuota() == null || in.getQuota() <= 0) throw new BizException("名额须为正整数");
        in.setId(null); in.setStatus("OPEN"); in.setListed(true);
        in.setCreatedBy(AuthContext.require().getId()); in.setCreatedAt(LocalDateTime.now());
        Activity saved = activityRepo.save(in);
        logService.log("CREATE", "公益活动:" + saved.getTitle(), "已发布");
        return ApiResult.ok(view(saved));
    }
    @PutMapping("/api/activities/{id}")
    public ApiResult<Map<String, Object>> update(@PathVariable Long id, @RequestBody Activity in) {
        requireHead();
        Activity a = activityRepo.findById(id).orElseThrow(() -> new BizException("活动不存在"));
        if (in.getTitle() != null) a.setTitle(in.getTitle());
        if (in.getStartTime() != null) a.setStartTime(in.getStartTime());
        if (in.getLocation() != null) a.setLocation(in.getLocation());
        if (in.getDescription() != null) a.setDescription(in.getDescription());
        if (in.getResult() != null) a.setResult(in.getResult());
        if (in.getQuota() != null) {
            long cnt = signupRepo.countByActivityId(id);
            if (in.getQuota() < cnt) throw new BizException("名额不能小于已报名人数(" + cnt + ")");
            a.setQuota(in.getQuota());
            if ("CLOSED".equals(a.getStatus()) && cnt < in.getQuota()) a.setStatus("OPEN");
        }
        logService.log("UPDATE", "公益活动:" + a.getTitle(), "成功");
        return ApiResult.ok(view(activityRepo.save(a)));
    }
    @PostMapping("/api/activities/{id}/offline")
    public ApiResult<Map<String, Object>> offline(@PathVariable Long id) {
        requireHead();
        Activity a = activityRepo.findById(id).orElseThrow(() -> new BizException("活动不存在"));
        a.setListed(false); activityRepo.save(a);
        logService.log("OFFLINE", "公益活动:" + a.getTitle(), "已下架");
        return ApiResult.ok(view(a));
    }
    @PostMapping("/api/activities/{id}/online")
    public ApiResult<Map<String, Object>> online(@PathVariable Long id) {
        requireHead();
        Activity a = activityRepo.findById(id).orElseThrow(() -> new BizException("活动不存在"));
        a.setListed(true); activityRepo.save(a);
        logService.log("PUBLISH", "公益活动:" + a.getTitle(), "重新上架");
        return ApiResult.ok(view(a));
    }
    @GetMapping("/api/activities/{id}/signups")
    public ApiResult<List<Map<String, Object>>> signups(@PathVariable Long id) {
        requireStaff();
        Activity a = activityRepo.findById(id).orElseThrow(() -> new BizException("活动不存在"));
        List<Map<String, Object>> out = new ArrayList<>();
        for (ActivitySignup s : signupRepo.findByActivityIdOrderByIdAsc(id)) {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", s.getId()); m.put("name", s.getName()); m.put("phoneMasked", mask(s.getPhone())); m.put("createdAt", s.getCreatedAt());
            out.add(m);
        }
        return ApiResult.ok(out);
    }
    @GetMapping("/api/activities/{id}/export")
    public ApiResult<Map<String, Object>> export(@PathVariable Long id) {
        requireStaff();
        Activity a = activityRepo.findById(id).orElseThrow(() -> new BizException("活动不存在"));
        LocalDateTime open = a.getStartTime().minusDays(1);
        if (LocalDateTime.now().isBefore(open))
            throw new BizException("活动前 1 天（" + open.format(DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm")) + "）起才可导出报名名单");
        StringBuilder sb = new StringBuilder("\uFEFF序号,姓名,手机号,报名时间\n");
        int i = 1;
        for (ActivitySignup s : signupRepo.findByActivityIdOrderByIdAsc(id)) {
            sb.append(i++).append(",").append(s.getName()).append(",").append(mask(s.getPhone())).append(",")
              .append(s.getCreatedAt().format(DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss"))).append("\n");
        }
        String filename = "报名名单-" + a.getTitle() + ".csv";
        logService.log("EXPORT", "公益活动:" + a.getTitle(), "导出报名名单" + (i - 1) + "条（手机号脱敏）");
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("filename", filename); m.put("content", sb.toString()); m.put("count", i - 1);
        return ApiResult.ok(m);
    }
    // ---- 患者端 ----
    @GetMapping("/api/patient/activities")
    public ApiResult<List<Map<String, Object>>> patientList() {
        Patient p = me();
        List<Map<String, Object>> out = new ArrayList<>();
        List<Activity> all = new ArrayList<>(activityRepo.findAll());
        all.forEach(this::refreshStatus);
        all.stream().filter(a -> Boolean.TRUE.equals(a.getListed()) && !"FINISHED".equals(a.getStatus()))
           .sorted(Comparator.comparing(Activity::getStartTime))
           .forEach(a -> {
               Map<String, Object> m = view(a);
               m.put("signed", signupRepo.existsByActivityIdAndPatientId(a.getId(), p.getId()));
               m.put("mySignup", signupRepo.findByPatientIdOrderByIdDesc(p.getId()).stream().filter(s -> s.getActivityId().equals(a.getId())).findFirst().orElse(null));
               out.add(m);
           });
        return ApiResult.ok(out);
    }
    @PostMapping("/api/patient/activities/{id}/signup")
    public ApiResult<Map<String, Object>> signup(@PathVariable Long id, @RequestBody Map<String, Object> body) {
        Patient p = me();
        Activity a = activityRepo.findById(id).orElseThrow(() -> new BizException("活动不存在"));
        if (!Boolean.TRUE.equals(a.getListed())) throw new BizException("活动已下架");
        refreshStatus(a);
        if ("FINISHED".equals(a.getStatus())) throw new BizException("活动已结束，无法报名");
        if (signupRepo.existsByActivityIdAndPatientId(id, p.getId())) throw new BizException("您已报名，不可重复报名");
        long cnt = signupRepo.countByActivityId(id);
        if (cnt >= a.getQuota()) {
            if (!"CLOSED".equals(a.getStatus())) { a.setStatus("CLOSED"); activityRepo.save(a); }
            throw new BizException("名额已满");
        }
        if ("CLOSED".equals(a.getStatus())) throw new BizException("活动报名已截止");
        String name = body.get("name") == null ? null : String.valueOf(body.get("name")).trim();
        String phone = body.get("phone") == null ? null : String.valueOf(body.get("phone")).trim();
        if (name == null || name.isBlank()) throw new BizException("姓名必填");
        if (phone == null || !phone.matches("^1[3-9]\\d{9}$")) throw new BizException("手机号格式不正确");
        ActivitySignup s = new ActivitySignup();
        s.setActivityId(id); s.setPatientId(p.getId()); s.setName(name); s.setPhone(phone); s.setCreatedAt(LocalDateTime.now());
        signupRepo.save(s);
        if (signupRepo.countByActivityId(id) >= a.getQuota()) { a.setStatus("CLOSED"); activityRepo.save(a); }
        logService.log("SIGNUP", "公益活动:" + a.getTitle(), "患者报名成功");
        Map<String, Object> m = view(a); m.put("signupName", name); m.put("signupPhone", phone);
        return ApiResult.ok(m);
    }
    private static String mask(String phone) {
        if (phone == null || phone.length() < 7) return phone;
        return phone.substring(0, 3) + "****" + phone.substring(phone.length() - 4);
    }
}
