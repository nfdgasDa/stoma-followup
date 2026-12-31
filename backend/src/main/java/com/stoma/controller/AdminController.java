package com.stoma.controller;

import com.stoma.common.ApiResult;
import com.stoma.common.BizException;
import com.stoma.config.AuthContext;
import com.stoma.entity.*;
import com.stoma.repo.*;
import com.stoma.service.LogService;
import com.stoma.service.PermissionService;
import com.stoma.service.RuleService;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.YearMonth;
import java.nio.charset.StandardCharsets;
import java.util.*;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/admin")
public class AdminController {
    private final SysUserRepo userRepo;
    private final HospitalRepo hospitalRepo;
    private final DepartmentRepo deptRepo;
    private final DictItemRepo dictRepo;
    private final OperationLogRepo logRepo;
    private final LogService logService;
    private final PatientRepo patientRepo;
    private final SurgeryInfoRepo surgeryRepo;
    private final FollowupPlanRepo planRepo;
    private final PasswordEncoder encoder;
    private final PermissionService permService;
    private final RuleService ruleService;
    private final WarningRecordRepo warningRepo;
    private final BindingRepo bindingRepo;
    private final SurveyPushRepo surveyPushRepo;
    private final ObjectMapper mapper = new ObjectMapper();
    @Value("${app.base-url:http://localhost:8080}")
    private String baseUrl;
    public AdminController(SysUserRepo userRepo, HospitalRepo hospitalRepo, DepartmentRepo deptRepo, DictItemRepo dictRepo,
                           OperationLogRepo logRepo, LogService logService, PatientRepo patientRepo,
                           SurgeryInfoRepo surgeryRepo, FollowupPlanRepo planRepo, PasswordEncoder encoder,
                           PermissionService permService, RuleService ruleService, WarningRecordRepo warningRepo,
                           BindingRepo bindingRepo, SurveyPushRepo surveyPushRepo) {
        this.userRepo = userRepo; this.hospitalRepo = hospitalRepo; this.deptRepo = deptRepo; this.dictRepo = dictRepo;
        this.logRepo = logRepo; this.logService = logService; this.patientRepo = patientRepo;
        this.surgeryRepo = surgeryRepo; this.planRepo = planRepo; this.encoder = encoder;
        this.permService = permService; this.ruleService = ruleService; this.warningRepo = warningRepo;
        this.bindingRepo = bindingRepo; this.surveyPushRepo = surveyPushRepo;
    }
    private void requireHead() { if (!AuthContext.isHead()) { logService.log("AUTH", "越权访问管理接口", "拒绝"); throw new BizException(403, "无权限：仅科室负责人可操作"); } }

    // ---- 医院 ----
    @GetMapping("/hospitals")
    public ApiResult<List<Hospital>> hospitals() { return ApiResult.ok(hospitalRepo.findAll()); }
    @PostMapping("/hospitals")
    public ApiResult<Hospital> addHospital(@RequestBody Hospital in) {
        requireHead();
        if (in.getName() == null || in.getName().isBlank()) throw new BizException("医院名称必填");
        in.setId(null);
        if (in.getStatus() == null || in.getStatus().isBlank()) in.setStatus("ACTIVE");
        Hospital saved = hospitalRepo.save(in);
        logService.log("CREATE", "医院:" + saved.getName(), "成功");
        return ApiResult.ok(saved);
    }
    @PutMapping("/hospitals/{id}")
    public ApiResult<Hospital> updateHospital(@PathVariable Long id, @RequestBody Hospital in) {
        requireHead();
        Hospital h = hospitalRepo.findById(id).orElseThrow(() -> new BizException("医院不存在"));
        if (in.getName() == null || in.getName().isBlank()) throw new BizException("医院名称必填");
        h.setName(in.getName()); h.setLevel(in.getLevel()); h.setAddress(in.getAddress()); h.setPhone(in.getPhone());
        if (in.getStatus() != null && !in.getStatus().isBlank()) {
            if ("DISABLED".equals(in.getStatus()) && deptRepo.findAll().stream().anyMatch(d -> id.equals(d.getHospitalId())))
                throw new BizException("该医院下存在科室，不可停用");
            h.setStatus(in.getStatus());
        }
        logService.log("UPDATE", "医院:" + id, "成功");
        return ApiResult.ok(hospitalRepo.save(h));
    }
    // ---- 科室 ----
    @GetMapping("/departments")
    public ApiResult<List<Department>> departments() { return ApiResult.ok(deptRepo.findAll()); }
    @PostMapping("/departments")
    public ApiResult<Department> addDept(@RequestBody Department d) {
        requireHead();
        if (d.getName() == null || d.getName().isBlank()) throw new BizException("科室名称必填");
        if (d.getHospitalId() == null && hospitalRepo.count() > 0) d.setHospitalId(hospitalRepo.findAll().get(0).getId());
        d.setId(null);
        d.setStatus(d.getStatus() == null ? "ACTIVE" : d.getStatus());
        Department saved = deptRepo.save(d);
        logService.log("CREATE", "科室:" + saved.getName(), "成功");
        return ApiResult.ok(saved);
    }
    @PutMapping("/departments/{id}")
    public ApiResult<Department> updateDept(@PathVariable Long id, @RequestBody Department in) {
        requireHead();
        Department d = deptRepo.findById(id).orElseThrow(() -> new BizException("科室不存在"));
        if (in.getName() != null) {
            if (in.getName().isBlank()) throw new BizException("科室名称必填");
            d.setName(in.getName());
        }
        if (in.getIntro() != null) d.setIntro(in.getIntro());
        if (in.getStatus() != null) {
            if ("DISABLED".equals(in.getStatus()) && !"DISABLED".equals(d.getStatus())) {
                boolean hasStaff = userRepo.findAll().stream().anyMatch(u -> id.equals(u.getDeptId()) && "ACTIVE".equals(u.getStatus()) && !"PATIENT".equals(u.getRole()));
                boolean hasPatient = patientRepo.findAll().stream().anyMatch(p -> id.equals(p.getDeptId()) && "ACTIVE".equals(p.getStatus()));
                if (hasStaff || hasPatient) throw new BizException("该科室下存在在职医护或在管患者，不可停用");
            }
            d.setStatus(in.getStatus());
        }
        if (in.getHospitalId() != null) d.setHospitalId(in.getHospitalId());
        Department saved = deptRepo.save(d);
        logService.log("UPDATE", "科室:" + saved.getName(), "成功");
        return ApiResult.ok(saved);
    }
    @DeleteMapping("/departments/{id}")
    public ApiResult<Void> deleteDept(@PathVariable Long id) {
        requireHead();
        Department d = deptRepo.findById(id).orElseThrow(() -> new BizException("科室不存在"));
        if (userRepo.findAll().stream().anyMatch(u -> id.equals(u.getDeptId()))) throw new BizException("该科室下存在用户，不可删除");
        if (patientRepo.findAll().stream().anyMatch(p -> id.equals(p.getDeptId()))) throw new BizException("该科室下存在患者档案，不可删除");
        deptRepo.delete(d);
        logService.log("DELETE", "科室:" + d.getName(), "成功");
        return ApiResult.ok();
    }
    // ---- 医护人员 ----
    @GetMapping("/staff")
    public ApiResult<List<Map<String, Object>>> staff() {
        requireHead();
        return ApiResult.ok(userRepo.findAll().stream()
                .filter(u -> !"PATIENT".equals(u.getRole()))
                .map(this::staffView).toList());
    }
    /** 医护个人二维码：患者扫码后填写基本信息与家属信息，自动建档并与该医护一对一绑定 */
    private Map<String, Object> staffView(SysUser u) {
        if (u.getQrToken() == null || u.getQrToken().isBlank()) {
            u.setQrToken(newQrToken()); userRepo.save(u);
        }
        Map<String, Object> m = userView(u);
        m.put("qrToken", u.getQrToken());
        m.put("qrContent", base() + "/patient/register?staffId=" + u.getId() + "&t=" + u.getQrToken());
        return m;
    }
    private String base() { return baseUrl == null ? "http://localhost:8080" : baseUrl.replaceAll("/+$", ""); }
    private String newQrToken() { return UUID.randomUUID().toString().replace("-", "").substring(0, 12); }
    @PostMapping("/users/{id}/regenerate-qr")
    public ApiResult<Map<String, Object>> regenerateQr(@PathVariable Long id) {
        requireHead();
        SysUser u = userRepo.findById(id).orElseThrow(() -> new BizException("用户不存在"));
        if ("PATIENT".equals(u.getRole())) throw new BizException("患者账号没有个人二维码");
        u.setQrToken(newQrToken());
        userRepo.save(u);
        logService.log("REGEN_QR", "医护:" + u.getUsername(), "重新生成个人二维码，旧二维码立即失效");
        return ApiResult.ok(staffView(u));
    }
    @DeleteMapping("/users/{id}")
    public ApiResult<Void> deleteUser(@PathVariable Long id) {
        requireHead();
        SysUser u = userRepo.findById(id).orElseThrow(() -> new BizException("用户不存在"));
        if (u.getId().equals(AuthContext.require().getId())) throw new BizException("不能删除当前登录账号");
        if ("HEAD".equals(u.getRole())) throw new BizException("科室负责人账号不可删除");
        if (!"PATIENT".equals(u.getRole())) {
            long patients = patientRepo.findAll().stream().filter(p -> id.equals(p.getDoctorId())).count();
            if (patients > 0) throw new BizException("该医护人员名下仍有在管患者（" + patients + " 人），不可删除，可改为停用");
        }
        userRepo.delete(u);
        logService.log("DELETE_USER", "用户:" + u.getUsername(), "成功");
        return ApiResult.ok();
    }
    // ---- 用户/医护 ----
    @GetMapping("/users")
    public ApiResult<List<Map<String, Object>>> users(@RequestParam(required = false) String keyword,
                                                      @RequestParam(required = false) String role,
                                                      @RequestParam(required = false) String status) {
        requireHead();
        return ApiResult.ok(userRepo.findAll().stream()
                .filter(u -> keyword == null || keyword.isBlank() || (u.getRealName() != null && u.getRealName().contains(keyword)) || u.getUsername().contains(keyword))
                .filter(u -> role == null || role.isBlank() || role.equals(u.getRole()))
                .filter(u -> status == null || status.isBlank() || status.equals(u.getStatus()))
                .map(this::userView).toList());
    }
    @PostMapping("/users")
    public ApiResult<Map<String, Object>> addUser(@RequestBody SysUser in) {
        requireHead();
        if (in.getUsername() == null || in.getUsername().isBlank()) throw new BizException("账号必填");
        if (in.getRole() == null || in.getRole().isBlank()) throw new BizException("角色必选");
        if (in.getDeptId() == null) throw new BizException("所属科室必选");
        if (userRepo.existsByUsername(in.getUsername())) throw new BizException("账号已存在");
        if (in.getStaffNo() != null && !in.getStaffNo().isBlank() && userRepo.findAll().stream().anyMatch(x -> in.getStaffNo().equals(x.getStaffNo())))
            throw new BizException("工号已存在");
        in.setId(null);
        in.setPassword(encoder.encode("123456"));
        in.setStatus("ACTIVE");
        in.setMustChangePwd(true);
        SysUser saved = userRepo.save(in);
        logService.log("CREATE", "用户:" + saved.getUsername(), "成功");
        return ApiResult.ok(userView(saved));
    }
    @PutMapping("/users/{id}")
    public ApiResult<Map<String, Object>> updateUser(@PathVariable Long id, @RequestBody SysUser in) {
        requireHead();
        SysUser u = userRepo.findById(id).orElseThrow(() -> new BizException("用户不存在"));
        if (in.getRealName() != null) u.setRealName(in.getRealName());
        if (in.getRole() != null && !in.getRole().isBlank()) u.setRole(in.getRole());
        if (in.getDeptId() != null) u.setDeptId(in.getDeptId());
        if (in.getPhone() != null && !in.getPhone().isBlank() && !in.getPhone().contains("*")) u.setPhone(in.getPhone());
        if (in.getTitle() != null) u.setTitle(in.getTitle());
        if (in.getStaffNo() != null && !in.getStaffNo().equals(u.getStaffNo())) {
            if (userRepo.findAll().stream().anyMatch(x -> in.getStaffNo().equals(x.getStaffNo()))) throw new BizException("工号已存在");
            u.setStaffNo(in.getStaffNo());
        }
        logService.log("UPDATE", "用户:" + u.getUsername(), "成功");
        return ApiResult.ok(userView(userRepo.save(u)));
    }
    @PostMapping("/users/{id}/reset-password")
    public ApiResult<Void> resetPwd(@PathVariable Long id) {
        requireHead();
        SysUser u = userRepo.findById(id).orElseThrow(() -> new BizException("用户不存在"));
        u.setPassword(encoder.encode("123456")); u.setMustChangePwd(true);
        userRepo.save(u);
        logService.log("RESET_PWD", "用户:" + u.getUsername(), "成功");
        return ApiResult.ok();
    }
    @PostMapping("/users/{id}/toggle")
    public ApiResult<Void> toggle(@PathVariable Long id) {
        requireHead();
        SysUser u = userRepo.findById(id).orElseThrow(() -> new BizException("用户不存在"));
        if (u.getId().equals(AuthContext.require().getId())) throw new BizException("不能停用当前登录账号");
        u.setStatus("ACTIVE".equals(u.getStatus()) ? "DISABLED" : "ACTIVE");
        userRepo.save(u);
        logService.log("TOGGLE_USER", "用户:" + u.getUsername(), "状态=" + u.getStatus());
        return ApiResult.ok();
    }
    private Map<String, Object> userView(SysUser u) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", u.getId()); m.put("username", u.getUsername()); m.put("realName", u.getRealName());
        m.put("role", u.getRole()); m.put("deptId", u.getDeptId()); m.put("status", u.getStatus());
        m.put("phone", maskPhone(u.getPhone())); m.put("staffNo", u.getStaffNo()); m.put("title", u.getTitle());
        boolean locked = u.getLockedUntil() != null && u.getLockedUntil().isAfter(LocalDateTime.now());
        m.put("locked", locked); m.put("lockedUntil", locked ? u.getLockedUntil() : null);
        m.put("deptName", u.getDeptId() == null ? null : deptRepo.findById(u.getDeptId()).map(Department::getName).orElse(null));
        m.put("mustChangePwd", u.getMustChangePwd());
        return m;
    }
    // ---- 字典 ----
    @GetMapping("/dicts")
    public ApiResult<List<DictItem>> dicts(@RequestParam(required = false) String type, @RequestParam(required = false) Boolean enabledOnly) {
        if (type == null || type.isBlank()) return ApiResult.ok(dictRepo.findAll());
        return ApiResult.ok(Boolean.TRUE.equals(enabledOnly) ? dictRepo.findByTypeAndEnabledTrueOrderBySortAsc(type) : dictRepo.findByTypeOrderBySortAsc(type));
    }
    @PostMapping("/dicts")
    public ApiResult<DictItem> addDict(@RequestBody DictItem d) {
        requireHead(); d.setId(null); if (d.getEnabled() == null) d.setEnabled(true);
        logService.log("CREATE", "字典:" + d.getType() + "/" + d.getLabel(), "成功");
        return ApiResult.ok(dictRepo.save(d));
    }
    @PutMapping("/dicts/{id}")
    public ApiResult<DictItem> updateDict(@PathVariable Long id, @RequestBody DictItem in) {
        requireHead();
        DictItem d = dictRepo.findById(id).orElseThrow(() -> new BizException("字典项不存在"));
        if (in.getLabel() != null) d.setLabel(in.getLabel());
        if (in.getSort() != null) d.setSort(in.getSort());
        if (in.getEnabled() != null) d.setEnabled(in.getEnabled());
        logService.log("UPDATE", "字典:" + d.getType() + "/" + d.getLabel(), "成功");
        return ApiResult.ok(dictRepo.save(d));
    }
    @DeleteMapping("/dicts/{id}")
    public ApiResult<Void> deleteDict(@PathVariable Long id) {
        requireHead();
        DictItem d = dictRepo.findById(id).orElseThrow(() -> new BizException("字典项不存在"));
        if (isDictReferenced(d)) throw new BizException("该字典项已被引用，不可删除");
        if (Boolean.FALSE.equals(d.getEnabled())) throw new BizException("该字典项已停用，不可删除");
        dictRepo.delete(d);
        logService.log("DELETE", "字典:" + d.getType() + "/" + d.getLabel(), "成功");
        return ApiResult.ok();
    }
    /** 字典项是否被患者、手术信息或随访计划引用（按字典类型映射到业务字段） */
    private boolean isDictReferenced(DictItem d) {
        String v = d.getValue();
        if (v == null || v.isBlank() || d.getType() == null) return false;
        return switch (d.getType()) {
            case "gender" -> patientRepo.findAll().stream().anyMatch(p -> v.equals(p.getGender()))
                    || surgeryRepo.findAll().stream().anyMatch(s -> v.equals(s.getGender()));
            case "stomaType" -> surgeryRepo.findAll().stream().anyMatch(s -> v.equals(s.getStomaType()));
            case "stomaNature" -> surgeryRepo.findAll().stream().anyMatch(s -> v.equals(s.getStomaNature()));
            case "followupMode" -> planRepo.findAll().stream().anyMatch(p -> v.equals(p.getMode()));
            default -> false;
        };
    }
    // ---- 日志（只读） ----
    @GetMapping("/logs")
    public ApiResult<List<OperationLog>> logs(@RequestParam(required = false) String userName,
                                              @RequestParam(required = false) String type,
                                              @RequestParam(required = false) String from,
                                              @RequestParam(required = false) String to) {
        requireHead();
        LocalDateTime f = from == null || from.isBlank() ? null : LocalDate.parse(from).atStartOfDay();
        LocalDateTime t = to == null || to.isBlank() ? null : LocalDate.parse(to).atTime(23, 59, 59);
        return ApiResult.ok(logRepo.search(userName, type, f, t));
    }

    private String maskPhone(String p) {
        if (p == null || p.length() < 7) return p;
        return p.substring(0, 3) + "****" + p.substring(p.length() - 4);
    }

    // ---- 角色与权限（P-07） ----
    @GetMapping("/roles")
    public ApiResult<Map<String, Object>> roles() {
        requireHead();
        Map<String, Object> out = permService.rolesView();
        List<Map<String, Object>> list = (List<Map<String, Object>>) out.get("roles");
        for (Map<String, Object> r : list) {
            String role = String.valueOf(r.get("role"));
            long cnt = "PATIENT".equals(role)
                    ? userRepo.findAll().stream().filter(u -> "PATIENT".equals(u.getRole())).count()
                    : userRepo.findAll().stream().filter(u -> !"PATIENT".equals(u.getRole()) && role.equals("HEAD".equals(u.getRole()) ? "HEAD" : "DOCTOR")).count();
            r.put("memberCount", cnt);
        }
        return ApiResult.ok(out);
    }
    @PutMapping("/roles/{role}")
    public ApiResult<Map<String, Object>> updateRole(@PathVariable String role, @RequestBody Map<String, Object> body) {
        requireHead();
        Object perms = body.get("permissions");
        List<String> list = perms instanceof List<?> l ? l.stream().map(String::valueOf).toList() : List.of();
        permService.updateRole(role, list);
        return ApiResult.ok(permService.rolesView());
    }

    // ---- 登录解锁 ----
    @PostMapping("/users/{id}/unlock")
    public ApiResult<Void> unlock(@PathVariable Long id) {
        requireHead();
        SysUser u = userRepo.findById(id).orElseThrow(() -> new BizException("用户不存在"));
        u.setFailCount(0); u.setLockedUntil(null); userRepo.save(u);
        logService.log("UNLOCK", "用户:" + u.getUsername(), "管理员解锁");
        return ApiResult.ok();
    }

    // ---- 评分规则与映射（P-11） ----
    @GetMapping("/rules")
    public ApiResult<Map<String, Object>> rules() {
        if ("PATIENT".equals(AuthContext.require().getRole())) throw new BizException(403, "无权限");
        return ApiResult.ok(ruleService.rules());
    }
    @PutMapping("/rules")
    public ApiResult<Map<String, Object>> updateRules(@RequestBody Map<String, Object> body) {
        permService.require("scale:manage");
        double pass = body.get("passRate") == null ? ruleService.passRate() : Double.parseDouble(String.valueOf(body.get("passRate")));
        double warn = body.get("warnRate") == null ? ruleService.warnRate() : Double.parseDouble(String.valueOf(body.get("warnRate")));
        return ApiResult.ok(ruleService.update(pass, warn));
    }

    // ---- 管理端统计概览（P-02 / P-19） ----
    @GetMapping("/overview")
    public ApiResult<Map<String, Object>> overview() {
        requireHead();
        LocalDate today = LocalDate.now();
        LocalDateTime monthStart = today.withDayOfMonth(1).atStartOfDay();
        List<Patient> patients = patientRepo.findAll();
        List<FollowupPlan> plans = planRepo.findAll();
        Map<Long, Long> doctorOf = patients.stream().filter(p -> p.getDoctorId() != null).collect(Collectors.toMap(Patient::getId, Patient::getDoctorId, (a, b) -> a));
        long total = patients.size();
        long newThisMonth = patients.stream().filter(p -> p.getCreatedAt() != null && !p.getCreatedAt().isBefore(monthStart)).count();
        Set<Long> activeBound = bindingRepo.findAll().stream().filter(b -> "ACTIVE".equals(b.getStatus())).map(Binding::getPatientId).collect(Collectors.toSet());
        long bound = patients.stream().filter(p -> activeBound.contains(p.getId()) || p.getUserId() != null).count();
        double bindRate = total == 0 ? 0 : Math.round(bound * 1000.0 / total) / 10.0;
        long pendingWarnings = warningRepo.findByStatus("PENDING").size();
        long monthFollowups = plans.stream().filter(p -> "DONE".equals(p.getStatus()) && p.getCompletedAt() != null && !p.getCompletedAt().isBefore(monthStart)).count();

        // 满意度均分（有效样本 >= 5 才展示）
        List<SurveyPush> submitted = surveyPushRepo.findByStatus("SUBMITTED");
        double satSum = 0; int satCnt = 0;
        for (SurveyPush push : submitted) {
            if (push.getAnswers() == null) continue;
            try {
                List<Map<String, Object>> ans = mapper.readValue(push.getAnswers(), new TypeReference<List<Map<String, Object>>>() {});
                double s = 0; int c = 0;
                for (Map<String, Object> a : ans) {
                    if (a.get("score") != null) { s += Double.parseDouble(String.valueOf(a.get("score"))); c++; }
                }
                if (c > 0) { satSum += s / c; satCnt++; }
            } catch (Exception ignored) {}
        }
        Double satAvg = satCnt >= 5 ? Math.round(satSum / satCnt * 100) / 100.0 : null;

        // 各时点完成率
        List<Map<String, Object>> timepoints = new ArrayList<>();
        for (String tp : RuleService.TIMEPOINTS) {
            List<FollowupPlan> tpPlans = plans.stream().filter(p -> tp.equals(p.getTimepoint())).toList();
            long done = tpPlans.stream().filter(p -> "DONE".equals(p.getStatus())).count();
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("timepoint", tp); m.put("total", tpPlans.size()); m.put("done", done);
            m.put("rate", tpPlans.isEmpty() ? null : Math.round(done * 1000.0 / tpPlans.size()) / 10.0);
            timepoints.add(m);
        }
        // 近 6 个月按时完成率趋势
        List<Map<String, Object>> trend = new ArrayList<>();
        YearMonth ym = YearMonth.from(today);
        for (int i = 5; i >= 0; i--) {
            YearMonth cur = ym.minusMonths(i);
            LocalDate from = cur.atDay(1), to = cur.atEndOfMonth();
            List<FollowupPlan> mp = plans.stream().filter(p -> p.getPlanDate() != null && !p.getPlanDate().isBefore(from) && !p.getPlanDate().isAfter(to)).toList();
            long done = mp.stream().filter(p -> "DONE".equals(p.getStatus())).count();
            long onTime = mp.stream().filter(p -> "DONE".equals(p.getStatus()) && p.getActualDate() != null && !p.getActualDate().isAfter(p.getPlanDate())).count();
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("month", cur.getMonthValue() + "月"); m.put("total", mp.size()); m.put("done", done);
            m.put("onTimeRate", mp.isEmpty() ? null : Math.round(onTime * 1000.0 / mp.size()) / 10.0);
            m.put("rate", mp.isEmpty() ? null : Math.round(done * 1000.0 / mp.size()) / 10.0);
            trend.add(m);
        }
        // 医护人员随访完成情况
        List<Map<String, Object>> staffStats = new ArrayList<>();
        Map<Long, String> staffNames = new HashMap<>();
        for (SysUser u : userRepo.findAll()) if (!"PATIENT".equals(u.getRole())) staffNames.put(u.getId(), u.getRealName() == null ? u.getUsername() : u.getRealName());
        for (Map.Entry<Long, String> e : staffNames.entrySet()) {
            List<FollowupPlan> sp = plans.stream().filter(p -> e.getKey().equals(doctorOf.get(p.getPatientId()))).toList();
            if (sp.isEmpty()) continue;
            long done = sp.stream().filter(p -> "DONE".equals(p.getStatus())).count();
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("name", e.getValue()); m.put("total", sp.size()); m.put("done", done);
            m.put("rate", Math.round(done * 1000.0 / sp.size()) / 10.0);
            staffStats.add(m);
        }
        staffStats.sort((a, b) -> Double.compare(((Number) b.get("rate")).doubleValue(), ((Number) a.get("rate")).doubleValue()));

        Map<String, Object> todayDyn = new LinkedHashMap<>();
        todayDyn.put("newPatients", patients.stream().filter(p -> p.getCreatedAt() != null && p.getCreatedAt().toLocalDate().equals(today)).count());
        todayDyn.put("doneFollowups", plans.stream().filter(p -> p.getCompletedAt() != null && p.getCompletedAt().toLocalDate().equals(today)).count());
        todayDyn.put("warnings", warningRepo.findAll().stream().filter(w -> w.getCreatedAt() != null && w.getCreatedAt().toLocalDate().equals(today)).count());

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("totalPatients", total); out.put("newThisMonth", newThisMonth); out.put("bindRate", bindRate);
        out.put("pendingWarnings", pendingWarnings); out.put("satisfactionAvg", satAvg);
        out.put("satisfactionSample", satCnt); out.put("monthFollowups", monthFollowups);
        out.put("timepoints", timepoints); out.put("trend", trend); out.put("staffStats", staffStats); out.put("today", todayDyn);
        return ApiResult.ok(out);
    }

    // ---- 统计看板指标下钻与导出（P-02 / P-19） ----
    @GetMapping("/overview/detail")
    public ApiResult<Map<String, Object>> overviewDetail(@RequestParam(required = false) String type) {
        requireHead();
        return ApiResult.ok(boardDataset(type));
    }

    @GetMapping("/overview/export")
    public ResponseEntity<byte[]> overviewExport(@RequestParam(required = false) String type) {
        requireHead();
        Map<String, Object> ds = boardDataset(type);
        @SuppressWarnings("unchecked")
        List<Map<String, Object>> columns = (List<Map<String, Object>>) ds.get("columns");
        @SuppressWarnings("unchecked")
        List<Map<String, Object>> rows = (List<Map<String, Object>>) ds.get("rows");
        StringBuilder sb = new StringBuilder("\uFEFF");
        sb.append(String.join(",", columns.stream().map(c -> csv(String.valueOf(c.get("label")))).toList())).append("\r\n");
        for (Map<String, Object> r : rows) {
            sb.append(String.join(",", columns.stream().map(c -> csv(r.get(c.get("key")) == null ? "" : String.valueOf(r.get(c.get("key"))))).toList())).append("\r\n");
        }
        logService.log("EXPORT", "统计看板导出:" + ds.get("title"), "共 " + rows.size() + " 行（手机号脱敏）");
        byte[] bytes = sb.toString().getBytes(StandardCharsets.UTF_8);
        String fileName = ds.get("title") + "-" + LocalDate.now() + ".csv";
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename*=UTF-8''" + urlEnc(fileName))
                .contentType(MediaType.parseMediaType("text/csv;charset=UTF-8"))
                .body(bytes);
    }

    private String csv(String v) {
        String s = v == null ? "" : v;
        if (s.contains(",") || s.contains("\"") || s.contains("\n") || s.contains("\r")) return "\"" + s.replace("\"", "\"\"") + "\"";
        return s;
    }
    private String urlEnc(String s) {
        try { return java.net.URLEncoder.encode(s, StandardCharsets.UTF_8).replace("+", "%20"); } catch (Exception e) { return s; }
    }

    private Map<String, Object> boardDataset(String type) {
        String t = type == null || type.isBlank() ? "patients" : type;
        LocalDateTime monthStart = LocalDate.now().withDayOfMonth(1).atStartOfDay();
        List<Patient> patients = patientRepo.findAll();
        Map<Long, Patient> patientById = new HashMap<>();
        for (Patient p : patients) patientById.put(p.getId(), p);
        Map<Long, String> deptNames = new HashMap<>();
        for (Department d : deptRepo.findAll()) deptNames.put(d.getId(), d.getName());
        Map<Long, String> staffNames = new HashMap<>();
        for (SysUser u : userRepo.findAll()) staffNames.put(u.getId(), u.getRealName() == null ? u.getUsername() : u.getRealName());

        List<Map<String, Object>> columns = new ArrayList<>();
        List<Map<String, Object>> rows = new ArrayList<>();
        String title;
        if ("warnings".equals(t)) {
            title = "待处理预警明细";
            for (String[] c : new String[][]{{"id", "预警编号"}, {"patientName", "患者"}, {"reason", "预警原因"}, {"createdAt", "触发时间"}}) columns.add(col(c[0], c[1]));
            for (WarningRecord w : warningRepo.findByStatus("PENDING")) {
                Patient p = patientById.get(w.getPatientId());
                Map<String, Object> r = new LinkedHashMap<>();
                r.put("id", w.getId()); r.put("patientName", p == null ? "—" : p.getName());
                r.put("reason", w.getReason() == null ? "" : w.getReason());
                r.put("createdAt", w.getCreatedAt() == null ? "" : w.getCreatedAt().toString().replace("T", " ").substring(0, Math.min(16, w.getCreatedAt().toString().length())));
                rows.add(r);
            }
        } else if ("surveys".equals(t)) {
            title = "满意度有效样本明细";
            for (String[] c : new String[][]{{"patientName", "患者"}, {"avgScore", "平均分"}, {"submittedAt", "提交时间"}}) columns.add(col(c[0], c[1]));
            for (SurveyPush push : surveyPushRepo.findByStatus("SUBMITTED")) {
                Double avg = surveyAvg(push.getAnswers());
                if (avg == null) continue;
                Patient p = patientById.get(push.getPatientId());
                Map<String, Object> r = new LinkedHashMap<>();
                r.put("patientName", p == null ? "—" : p.getName());
                r.put("avgScore", Math.round(avg * 100) / 100.0);
                r.put("submittedAt", push.getSubmittedAt() == null ? "" : push.getSubmittedAt().toString().replace("T", " ").substring(0, Math.min(16, push.getSubmittedAt().toString().length())));
                rows.add(r);
            }
        } else if ("followups".equals(t)) {
            title = "本月完成随访明细";
            for (String[] c : new String[][]{{"patientName", "患者"}, {"timepoint", "时点"}, {"doctorName", "主管医护"}, {"planDate", "计划日期"}, {"completedAt", "完成时间"}, {"makeup", "是否补录"}}) columns.add(col(c[0], c[1]));
            for (FollowupPlan plan : planRepo.findAll()) {
                if (!"DONE".equals(plan.getStatus()) || plan.getCompletedAt() == null || plan.getCompletedAt().isBefore(monthStart)) continue;
                Patient p = patientById.get(plan.getPatientId());
                Map<String, Object> r = new LinkedHashMap<>();
                r.put("patientName", p == null ? "—" : p.getName());
                r.put("timepoint", plan.getTimepoint());
                r.put("doctorName", p == null || p.getDoctorId() == null ? "—" : staffNames.getOrDefault(p.getDoctorId(), "—"));
                r.put("planDate", plan.getPlanDate() == null ? "" : plan.getPlanDate().toString());
                r.put("completedAt", plan.getCompletedAt().toString().replace("T", " ").substring(0, 16));
                r.put("makeup", Boolean.TRUE.equals(plan.getMakeup()) ? "是" : "否");
                rows.add(r);
            }
        } else {
            boolean onlyNew = "new".equals(t);
            boolean onlyBound = "bound".equals(t);
            title = onlyNew ? "本月新增患者明细" : (onlyBound ? "已绑定患者明细" : "在管患者明细");
            for (String[] c : new String[][]{{"name", "姓名"}, {"gender", "性别"}, {"age", "年龄"}, {"phone", "手机号（脱敏）"}, {"deptName", "科室"}, {"doctorName", "主管医护"}, {"bound", "绑定状态"}, {"createdAt", "建档时间"}}) columns.add(col(c[0], c[1]));
            Set<Long> activeBound = bindingRepo.findAll().stream().filter(b -> "ACTIVE".equals(b.getStatus())).map(Binding::getPatientId).collect(Collectors.toSet());
            for (Patient p : patients) {
                boolean bound = activeBound.contains(p.getId()) || p.getUserId() != null;
                if (onlyNew && (p.getCreatedAt() == null || p.getCreatedAt().isBefore(monthStart))) continue;
                if (onlyBound && !bound) continue;
                Map<String, Object> r = new LinkedHashMap<>();
                r.put("name", p.getName());
                r.put("gender", "M".equals(p.getGender()) ? "男" : "女");
                r.put("age", p.getAge());
                r.put("phone", maskPhone(p.getPhone()));
                r.put("deptName", p.getDeptId() == null ? "—" : deptNames.getOrDefault(p.getDeptId(), "—"));
                r.put("doctorName", p.getDoctorId() == null ? "—" : staffNames.getOrDefault(p.getDoctorId(), "—"));
                r.put("bound", bound ? "已绑定" : "未绑定");
                r.put("createdAt", p.getCreatedAt() == null ? "" : p.getCreatedAt().toString().replace("T", " ").substring(0, 16));
                rows.add(r);
            }
        }
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("type", t); out.put("title", title); out.put("columns", columns); out.put("rows", rows);
        out.put("total", rows.size());
        return out;
    }
    private Map<String, Object> col(String key, String label) {
        Map<String, Object> m = new LinkedHashMap<>(); m.put("key", key); m.put("label", label); return m;
    }
    private Double surveyAvg(String answers) {
        if (answers == null) return null;
        try {
            List<Map<String, Object>> ans = mapper.readValue(answers, new TypeReference<List<Map<String, Object>>>() {});
            double s = 0; int c = 0;
            for (Map<String, Object> a : ans) if (a.get("score") != null) { s += Double.parseDouble(String.valueOf(a.get("score"))); c++; }
            return c > 0 ? s / c : null;
        } catch (Exception e) { return null; }
    }
}
