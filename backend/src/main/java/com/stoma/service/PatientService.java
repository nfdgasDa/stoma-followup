package com.stoma.service;

import com.stoma.common.BizException;
import com.stoma.config.AuthContext;
import com.stoma.entity.*;
import com.stoma.repo.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.*;

@Service
public class PatientService {
    private final PatientRepo patientRepo;
    private final BindCodeRepo bindCodeRepo;
    private final BindingRepo bindingRepo;
    private final SurgeryInfoRepo surgeryRepo;
    private final FollowupPlanRepo planRepo;
    private final SysUserRepo userRepo;
    private final LogService logService;
    private final com.stoma.repo.ScaleRepo scaleRepo;
    private final PlanTemplateRepo templateRepo;
    @Value("${app.base-url:http://localhost:8080}")
    private String baseUrl;
    public PatientService(PatientRepo patientRepo, BindCodeRepo bindCodeRepo, BindingRepo bindingRepo, SurgeryInfoRepo surgeryRepo,
                          FollowupPlanRepo planRepo, SysUserRepo userRepo, LogService logService, com.stoma.repo.ScaleRepo scaleRepo,
                          PlanTemplateRepo templateRepo) {
        this.patientRepo = patientRepo; this.bindCodeRepo = bindCodeRepo; this.bindingRepo = bindingRepo;
        this.surgeryRepo = surgeryRepo; this.planRepo = planRepo; this.userRepo = userRepo; this.logService = logService; this.scaleRepo = scaleRepo;
        this.templateRepo = templateRepo;
    }
    public void checkScope(Patient p) {
        SysUser u = AuthContext.require();
        if ("HEAD".equals(u.getRole())) return;
        if ("DOCTOR".equals(u.getRole())) {
            if (!u.getId().equals(p.getDoctorId())) { logService.log("AUTH", "访问非本人主管患者:" + p.getId(), "拒绝"); throw new BizException(403, "无权限访问该患者"); }
            return;
        }
        if ("PATIENT".equals(u.getRole())) { if (p.getUserId() != null && p.getUserId().equals(u.getId())) return; throw new BizException(403, "无权限访问该患者"); }
        throw new BizException(403, "无权限");
    }
    public Patient create(Map<String, Object> body) {
        SysUser u = AuthContext.require();
        Patient p = new Patient();
        p.setName(str(body.get("name"))); p.setGender(str(body.get("gender")));
        p.setAge(body.get("age") == null ? null : Integer.valueOf(str(body.get("age"))));
        p.setPhone(str(body.get("phone"))); p.setInpatientNo(str(body.get("inpatientNo")));
        p.setAddress(str(body.get("address")));
        p.setFamilyName(str(body.get("familyName")));
        p.setFamilyRelation(str(body.get("familyRelation")));
        p.setFamilyPhone(str(body.get("familyPhone")));
        if (isBlank(p.getName()) || isBlank(p.getInpatientNo()) || isBlank(p.getPhone())) throw new BizException("姓名、手机号、住院号必填");
        if (!p.getPhone().matches("^1[3-9]\\d{9}$")) throw new BizException("手机号格式不正确");
        if (!isBlank(p.getFamilyPhone()) && !p.getFamilyPhone().matches("^1[3-9]\\d{9}$")) throw new BizException("家属手机号格式不正确");
        Long deptId = u.getDeptId() == null ? 1L : u.getDeptId();
        p.setDeptId(deptId);
        if (patientRepo.findByInpatientNoAndDeptId(p.getInpatientNo(), deptId).isPresent()) throw new BizException("住院号已存在");
        p.setDoctorId("DOCTOR".equals(u.getRole()) ? u.getId() : (body.get("doctorId") == null ? null : Long.valueOf(str(body.get("doctorId")))));
        p.setStatus("ACTIVE"); p.setCreatedAt(LocalDateTime.now());
        Patient saved = patientRepo.save(p);
        logService.log("CREATE", "患者:" + saved.getName() + "(" + saved.getInpatientNo() + ")", "成功");
        return saved;
    }
    public List<Patient> list(String keyword) {
        SysUser u = AuthContext.require();
        List<Patient> all = "HEAD".equals(u.getRole()) ? patientRepo.findAll() : patientRepo.findByDoctorId(u.getId());
        return all.stream().filter(p -> isBlank(keyword) || (p.getName() != null && p.getName().contains(keyword)) || (p.getPhone() != null && p.getPhone().contains(keyword)) || (p.getInpatientNo() != null && p.getInpatientNo().contains(keyword))).toList();
    }
    /** 修改患者档案（基本信息、住址、家属信息） */
    public Patient updateArchive(Long id, Map<String, Object> body) {
        Patient p = patientRepo.findById(id).orElseThrow(() -> new BizException("患者不存在"));
        checkScope(p);
        String name = body.get("name") == null ? p.getName() : str(body.get("name"));
        String gender = body.get("gender") == null ? p.getGender() : str(body.get("gender"));
        Integer age = body.get("age") == null ? p.getAge() : Integer.valueOf(str(body.get("age")));
        String phone = body.get("phone") == null ? p.getPhone() : str(body.get("phone"));
        String inpatientNo = body.get("inpatientNo") == null ? p.getInpatientNo() : str(body.get("inpatientNo"));
        if (isBlank(name) || isBlank(inpatientNo) || isBlank(phone)) throw new BizException("姓名、手机号、住院号必填");
        if (!phone.matches("^1[3-9]\\d{9}$")) throw new BizException("手机号格式不正确");
        String familyPhone = body.containsKey("familyPhone") ? str(body.get("familyPhone")) : p.getFamilyPhone();
        if (!isBlank(familyPhone) && !familyPhone.matches("^1[3-9]\\d{9}$")) throw new BizException("家属手机号格式不正确");
        if (!phone.equals(p.getPhone()) && p.getUserId() != null) throw new BizException("已开通账号的患者不可修改手机号");
        if (!inpatientNo.equals(p.getInpatientNo()) && patientRepo.findByInpatientNoAndDeptId(inpatientNo, p.getDeptId()).isPresent())
            throw new BizException("住院号已存在");
        p.setName(name); p.setGender(gender); p.setAge(age); p.setPhone(phone); p.setInpatientNo(inpatientNo);
        if (body.containsKey("address")) p.setAddress(str(body.get("address")));
        if (body.containsKey("familyName")) p.setFamilyName(str(body.get("familyName")));
        if (body.containsKey("familyRelation")) p.setFamilyRelation(str(body.get("familyRelation")));
        p.setFamilyPhone(familyPhone);
        Patient saved = patientRepo.save(p);
        logService.log("UPDATE_PATIENT", "患者:" + saved.getName(), "修改档案");
        return saved;
    }

    /** 患者扫描医护人员个人二维码注册：填写基本信息与家属信息、建档、开通账号并与该医护一对一绑定 */
    @Transactional
    public Map<String, Object> registerByStaffQr(Map<String, Object> body) {
        Long staffId;
        try { staffId = Long.valueOf(str(body.get("staffId"))); } catch (Exception e) { throw new BizException("缺少或非法的医护编号"); }
        SysUser staff = userRepo.findById(staffId).orElseThrow(() -> new BizException("医护人员不存在"));
        if ("PATIENT".equals(staff.getRole()) || !"ACTIVE".equals(staff.getStatus())) throw new BizException("该医护人员账号不可用，请联系医院");
        if (staff.getQrToken() == null || !staff.getQrToken().equals(str(body.get("t")))) throw new BizException("二维码已失效，请向医护人员索取最新二维码");
        String name = str(body.get("name")); String gender = str(body.get("gender"));
        String phone = str(body.get("phone")); String inpatientNo = str(body.get("inpatientNo"));
        String familyName = str(body.get("familyName")); String familyRelation = str(body.get("familyRelation"));
        String familyPhone = str(body.get("familyPhone"));
        if (isBlank(name) || isBlank(gender) || isBlank(phone) || isBlank(inpatientNo)) throw new BizException("姓名、性别、手机号、住院号必填");
        if (!"M".equals(gender) && !"F".equals(gender)) throw new BizException("性别参数不正确");
        if (!phone.matches("^1[3-9]\\d{9}$")) throw new BizException("手机号格式不正确");
        if (isBlank(familyName) || isBlank(familyRelation) || isBlank(familyPhone)) throw new BizException("家属姓名、关系、联系电话必填");
        if (!familyPhone.matches("^1[3-9]\\d{9}$")) throw new BizException("家属手机号格式不正确");
        Integer age = null;
        if (body.get("age") != null && !isBlank(str(body.get("age")))) {
            try { age = Integer.valueOf(str(body.get("age"))); } catch (Exception e) { throw new BizException("年龄格式不正确"); }
            if (age < 0 || age > 130) throw new BizException("年龄范围不正确");
        }
        Long deptId = staff.getDeptId() == null ? 1L : staff.getDeptId();
        Patient p = patientRepo.findFirstByPhoneAndInpatientNoOrderByIdDesc(phone, inpatientNo).orElse(null);
        if (p == null) {
            if (patientRepo.findByInpatientNoAndDeptId(inpatientNo, deptId).isPresent())
                throw new BizException("该住院号已建档，请核对手机号或联系医护人员");
            p = new Patient();
            p.setDeptId(deptId);
            p.setStatus("ACTIVE");
            p.setCreatedAt(LocalDateTime.now());
        } else if (bindingRepo.findFirstByPatientIdAndStatus(p.getId(), "ACTIVE").isPresent()) {
            throw new BizException(1002, "该患者已完成绑定，请直接登录患者端");
        }
        p.setName(name); p.setGender(gender); p.setAge(age); p.setPhone(phone); p.setInpatientNo(inpatientNo);
        p.setAddress(str(body.get("address")));
        p.setFamilyName(familyName); p.setFamilyRelation(familyRelation); p.setFamilyPhone(familyPhone);
        p.setDoctorId(staff.getId());
        SysUser u = userRepo.findByUsername(phone).orElse(null);
        if (u != null && !"PATIENT".equals(u.getRole())) throw new BizException("该手机号已被非患者账号占用，请联系管理员");
        if (u == null) {
            u = new SysUser();
            u.setUsername(phone); u.setRealName(name); u.setRole("PATIENT"); u.setDeptId(deptId);
            u.setStatus("ACTIVE"); u.setMustChangePwd(false); u.setPhone(phone);
            u.setPassword(new org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder().encode("123456"));
            u = userRepo.save(u);
        }
        p.setUserId(u.getId());
        Patient saved = patientRepo.save(p);
        Binding b = new Binding();
        b.setPatientId(saved.getId()); b.setDoctorId(staff.getId()); b.setStatus("ACTIVE"); b.setBoundAt(LocalDateTime.now());
        bindingRepo.save(b);
        logService.log("REGISTER", "患者:" + saved.getName() + "(扫码注册，医护:" + staff.getRealName() + ")", "成功");
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("patientId", saved.getId()); m.put("patientName", saved.getName());
        m.put("username", phone); m.put("doctorId", staff.getId()); m.put("doctorName", staff.getRealName());
        return m;
    }

    /** 患者在患者端凭手机号 + 住院号生成一次性绑定码（二维码链接指向医护端确认页） */
    public Map<String, Object> patientGenerateBindCode(String phone, String inpatientNo) {
        if (isBlank(phone) || !phone.trim().matches("^1[3-9]\\d{9}$")) throw new BizException("手机号格式不正确");
        if (isBlank(inpatientNo)) throw new BizException("请输入住院号");
        Patient p = patientRepo.findFirstByPhoneAndInpatientNoOrderByIdDesc(phone.trim(), inpatientNo.trim())
                .orElseThrow(() -> new BizException("未找到匹配的患者档案，请联系医护人员确认手机号与住院号"));
        if (bindingRepo.findFirstByPatientIdAndStatus(p.getId(), "ACTIVE").isPresent()) throw new BizException(1002, "已绑定，无需重复绑定");
        // 同一患者只保留一个有效码：新码生成后旧码立即失效
        for (BindCode old : bindCodeRepo.findByPatientIdAndUsedFalse(p.getId())) {
            old.setExpireAt(LocalDateTime.now().minusSeconds(1));
            bindCodeRepo.save(old);
        }
        BindCode c = new BindCode();
        c.setPatientId(p.getId());
        String code;
        do { code = String.format("%06d", new Random().nextInt(1000000)); } while (bindCodeRepo.findByCode(code).isPresent());
        c.setCode(code);
        c.setExpireAt(LocalDateTime.now().plusHours(24));
        c.setUsed(false); c.setCreatedAt(LocalDateTime.now());
        bindCodeRepo.save(c);
        logService.log("BIND_CODE", "患者:" + p.getName(), "患者端生成绑定码");
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("code", c.getCode()); m.put("expireAt", c.getExpireAt());
        String base = baseUrl == null ? "http://localhost:8080" : baseUrl.replaceAll("/+$", "");
        m.put("qrContent", base + "/staff/bind?code=" + c.getCode());
        return m;
    }

    /** 患者端轮询绑定状态：valid=码仍可用，bound=该患者已完成绑定 */
    public Map<String, Object> patientBindStatus(String code) {
        BindCode c = isBlank(code) ? null : bindCodeRepo.findByCode(code.trim()).orElse(null);
        boolean valid = c != null && !Boolean.TRUE.equals(c.getUsed()) && c.getExpireAt() != null && c.getExpireAt().isAfter(LocalDateTime.now());
        boolean bound = c != null && bindingRepo.findFirstByPatientIdAndStatus(c.getPatientId(), "ACTIVE").isPresent();
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("valid", valid); m.put("bound", bound);
        return m;
    }

    /** 医护扫码后校验绑定码并返回待确认的患者信息 */
    public Map<String, Object> previewBindCode(String code) {
        requireStaffRole();
        BindCode c = requireUsableCode(code);
        Patient p = patientRepo.findById(c.getPatientId()).orElseThrow(() -> new BizException(1001, "绑定码已失效，请患者在患者端重新生成"));
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("code", c.getCode()); m.put("expireAt", c.getExpireAt());
        m.put("patientId", p.getId()); m.put("name", p.getName());
        m.put("gender", p.getGender()); m.put("age", p.getAge());
        m.put("inpatientNo", p.getInpatientNo());
        m.put("phoneMasked", maskPhone(p.getPhone()));
        return m;
    }

    /** 医护扫码确认绑定：患者与扫码医护建立一对一关系，并创建患者登录账号 */
    public Map<String, Object> confirmBind(String code) {
        SysUser staff = AuthContext.require();
        requireStaffRole();
        BindCode c = requireUsableCode(code);
        Patient p = patientRepo.findById(c.getPatientId()).orElseThrow(() -> new BizException(1001, "绑定码已失效，请患者在患者端重新生成"));
        String loginPhone = p.getPhone();
        if (isBlank(loginPhone) || !loginPhone.matches("^1[3-9]\\d{9}$")) throw new BizException("手机号格式不正确");
        SysUser u = userRepo.findByUsername(loginPhone).orElse(null);
        if (u != null && !"PATIENT".equals(u.getRole())) throw new BizException("该手机号已被非患者账号占用，请联系管理员");
        if (u == null) {
            u = new SysUser();
            u.setUsername(loginPhone); u.setRealName(p.getName()); u.setRole("PATIENT"); u.setDeptId(p.getDeptId());
            u.setStatus("ACTIVE"); u.setMustChangePwd(false); u.setPhone(loginPhone);
            u.setPassword(new org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder().encode("123456"));
            u = userRepo.save(u);
        }
        // 一对一：患者归属扫码确认的医护，并建立唯一生效绑定
        p.setUserId(u.getId()); p.setDoctorId(staff.getId()); patientRepo.save(p);
        Binding b = new Binding();
        b.setPatientId(p.getId()); b.setDoctorId(staff.getId()); b.setStatus("ACTIVE"); b.setBoundAt(LocalDateTime.now());
        bindingRepo.save(b);
        c.setUsed(true); c.setUsedByUserId(staff.getId()); bindCodeRepo.save(c);
        logService.log("BIND", "患者:" + p.getName(), "医护扫码确认绑定");
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("patientId", p.getId()); m.put("patientName", p.getName());
        m.put("userId", u.getId()); m.put("username", u.getUsername()); m.put("doctorId", staff.getId());
        return m;
    }

    private void requireStaffRole() {
        SysUser u = AuthContext.require();
        if (!"HEAD".equals(u.getRole()) && !"DOCTOR".equals(u.getRole())) throw new BizException(403, "无权限：仅医护可操作");
    }

    private BindCode requireUsableCode(String code) {
        BindCode c = isBlank(code) ? null : bindCodeRepo.findByCode(code.trim()).orElse(null);
        if (c == null) throw new BizException(1001, "绑定码已失效，请患者在患者端重新生成");
        Patient p = patientRepo.findById(c.getPatientId()).orElseThrow(() -> new BizException(1001, "绑定码已失效，请患者在患者端重新生成"));
        if (bindingRepo.findFirstByPatientIdAndStatus(p.getId(), "ACTIVE").isPresent()) throw new BizException(1002, "已绑定，无需重复绑定");
        if (Boolean.TRUE.equals(c.getUsed()) || c.getExpireAt() == null || c.getExpireAt().isBefore(LocalDateTime.now()))
            throw new BizException(1001, "绑定码已失效，请患者在患者端重新生成");
        return c;
    }

    private static String maskPhone(String phone) {
        if (phone == null || phone.length() < 7) return phone;
        return phone.substring(0, 3) + "****" + phone.substring(phone.length() - 4);
    }
    public Binding rebind(Long patientId, Long newDoctorId, String reason) {
        Patient p = patientRepo.findById(patientId).orElseThrow(() -> new BizException("患者不存在"));
        checkScope(p);
        if (isBlank(reason)) throw new BizException("改绑原因必填");
        SysUser nd = userRepo.findById(newDoctorId).orElseThrow(() -> new BizException("目标医护不存在"));
        if (!"DOCTOR".equals(nd.getRole()) && !"HEAD".equals(nd.getRole())) throw new BizException("目标账号不是医护");
        bindingRepo.findFirstByPatientIdAndStatus(patientId, "ACTIVE").ifPresent(old -> {
            old.setStatus("RELEASED"); old.setReleasedAt(LocalDateTime.now()); old.setReleaseReason(reason); bindingRepo.save(old);
        });
        Binding b = new Binding();
        b.setPatientId(patientId); b.setDoctorId(newDoctorId); b.setStatus("ACTIVE"); b.setBoundAt(LocalDateTime.now());
        p.setDoctorId(newDoctorId); patientRepo.save(p);
        logService.log("REBIND", "患者:" + p.getName() + " -> 医护:" + nd.getRealName(), "原因:" + reason);
        return bindingRepo.save(b);
    }
    public List<Binding> bindings(Long patientId) { return bindingRepo.findByPatientIdOrderByIdDesc(patientId); }
    public SurgeryInfo saveSurgery(Long patientId, SurgeryInfo in) {
        Patient p = patientRepo.findById(patientId).orElseThrow(() -> new BizException("患者不存在"));
        checkScope(p);
        if (isBlank(in.getInpatientNo()) || in.getSurgeryDate() == null || in.getDischargeDate() == null || isBlank(in.getStomaType()))
            throw new BizException("住院号、手术日期、出院日期、造口类型为必填项");
        in.setId(null); in.setPatientId(patientId);
        SurgeryInfo saved = surgeryRepo.findByPatientId(patientId).map(old -> {
            in.setId(old.getId()); return surgeryRepo.save(in);
        }).orElseGet(() -> surgeryRepo.save(in));
        logService.log("SAVE_SURGERY", "患者:" + p.getName(), "成功");
        return saved;
    }
    public List<FollowupPlan> generatePlans(Long patientId) {
        Patient p = patientRepo.findById(patientId).orElseThrow(() -> new BizException("患者不存在"));
        checkScope(p);
        SurgeryInfo s = surgeryRepo.findByPatientId(patientId).orElse(null);
        if (s == null || s.getDischargeDate() == null) throw new BizException("请先补录出院日期");
        List<FollowupPlan> exist = planRepo.findByPatientIdOrderByPlanDateAsc(patientId);
        if (!exist.isEmpty()) throw new BizException("已生成随访计划，无需重复生成");
        List<PlanTemplate> templates = templateRepo.findByEnabledTrueOrderByOffsetDaysAsc();
        List<FollowupPlan> out = new ArrayList<>();
        if (!templates.isEmpty()) {
            for (PlanTemplate t : templates) {
                FollowupPlan pl = new FollowupPlan();
                pl.setPatientId(patientId); pl.setTimepoint(t.getTimepoint());
                int off = t.getOffsetDays() == null ? 0 : t.getOffsetDays();
                pl.setPlanDate(s.getDischargeDate().plusDays(off)); pl.setOriginalPlanDate(pl.getPlanDate());
                pl.setStatus("PENDING");
                pl.setMode(t.getMode() == null || t.getMode().isBlank() ? "PHONE" : t.getMode());
                Long sid = t.getScaleId();
                if (sid == null && t.getTimepoint() != null) sid = scaleRepo.findByCode("SCALE_" + t.getTimepoint()).map(Scale::getId).orElse(null);
                pl.setScaleId(sid);
                pl.setCreatedAt(LocalDateTime.now());
                out.add(planRepo.save(pl));
            }
            logService.log("GEN_PLAN", "患者:" + p.getName(), "按随访计划模板生成" + out.size() + "条随访计划");
            return out;
        }
        int[] offsets = {0, 7, 30, 90, 180};
        String[] tps = {"D0", "D7", "D30", "D90", "D180"};
        for (int i = 0; i < tps.length; i++) {
            FollowupPlan pl = new FollowupPlan();
            pl.setPatientId(patientId); pl.setTimepoint(tps[i]);
            pl.setPlanDate(s.getDischargeDate().plusDays(offsets[i])); pl.setOriginalPlanDate(pl.getPlanDate());
            pl.setStatus("PENDING"); pl.setMode(i == 0 ? "CLINIC" : (i == 1 ? "ONLINE" : "PHONE"));
            scaleRepo.findByCode("SCALE_" + tps[i]).ifPresent(sc -> pl.setScaleId(sc.getId()));
            pl.setCreatedAt(LocalDateTime.now());
            out.add(planRepo.save(pl));
        }
        logService.log("GEN_PLAN", "患者:" + p.getName(), "生成5条随访计划");
        return out;
    }
    public void refreshOverdue() {
        LocalDate today = LocalDate.now();
        planRepo.findAll().forEach(pl -> {
            if ("PENDING".equals(pl.getStatus()) && pl.getPlanDate().isBefore(today)) {
                long days = java.time.temporal.ChronoUnit.DAYS.between(pl.getPlanDate(), today);
                String ns = days >= 7 ? "RISK" : "OVERDUE";
                if (!ns.equals(pl.getStatus())) { pl.setStatus(ns); planRepo.save(pl); }
            }
        });
    }
    private static boolean isBlank(String s) { return s == null || s.isBlank(); }
    private static String str(Object o) { return o == null ? null : String.valueOf(o); }
}
