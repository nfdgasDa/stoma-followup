package com.stoma.service;

import com.stoma.common.BizException;
import com.stoma.config.AuthContext;
import com.stoma.entity.*;
import com.stoma.repo.*;
import org.springframework.stereotype.Service;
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
    public PatientService(PatientRepo patientRepo, BindCodeRepo bindCodeRepo, BindingRepo bindingRepo, SurgeryInfoRepo surgeryRepo,
                          FollowupPlanRepo planRepo, SysUserRepo userRepo, LogService logService, com.stoma.repo.ScaleRepo scaleRepo) {
        this.patientRepo = patientRepo; this.bindCodeRepo = bindCodeRepo; this.bindingRepo = bindingRepo;
        this.surgeryRepo = surgeryRepo; this.planRepo = planRepo; this.userRepo = userRepo; this.logService = logService; this.scaleRepo = scaleRepo;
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
        if (isBlank(p.getName()) || isBlank(p.getInpatientNo()) || isBlank(p.getPhone())) throw new BizException("姓名、手机号、住院号必填");
        if (!p.getPhone().matches("^1[3-9]\\d{9}$")) throw new BizException("手机号格式不正确");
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
        return all.stream().filter(p -> isBlank(keyword) || (p.getName() != null && p.getName().contains(keyword)) || (p.getInpatientNo() != null && p.getInpatientNo().contains(keyword))).toList();
    }
    public Map<String, Object> generateBindCode(Long patientId) {
        Patient p = patientRepo.findById(patientId).orElseThrow(() -> new BizException("患者不存在"));
        checkScope(p);
        if (bindingRepo.findFirstByPatientIdAndStatus(patientId, "ACTIVE").isPresent()) throw new BizException(1002, "已绑定，无需重复绑定");
        BindCode c = new BindCode();
        c.setPatientId(patientId);
        c.setCode(String.format("%06d", new Random().nextInt(1000000)));
        c.setExpireAt(LocalDateTime.now().plusHours(24));
        c.setUsed(false); c.setCreatedAt(LocalDateTime.now());
        bindCodeRepo.save(c);
        logService.log("BIND_CODE", "患者:" + p.getName(), "生成绑定码");
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("code", c.getCode()); m.put("expireAt", c.getExpireAt()); m.put("qrContent", "stoma://bind?code=" + c.getCode());
        return m;
    }
    public Map<String, Object> patientBind(String code, String phone) {
        BindCode c = bindCodeRepo.findByCode(code).orElse(null);
        if (c == null) throw new BizException(1001, "绑定码已失效，请联系医护人员重新获取");
        Patient p = patientRepo.findById(c.getPatientId()).orElseThrow(() -> new BizException(1001, "绑定码已失效，请联系医护人员重新获取"));
        // 已绑定患者重复扫码优先返回 1002，再判断绑定码是否已使用或过期
        if (bindingRepo.findFirstByPatientIdAndStatus(p.getId(), "ACTIVE").isPresent()) throw new BizException(1002, "已绑定，无需重复绑定");
        if (Boolean.TRUE.equals(c.getUsed()) || c.getExpireAt().isBefore(LocalDateTime.now())) throw new BizException(1001, "绑定码已失效，请联系医护人员重新获取");
        String loginPhone = isBlank(phone) ? p.getPhone() : phone;
        if (!loginPhone.matches("^1[3-9]\\d{9}$")) throw new BizException("手机号格式不正确");
        SysUser u = userRepo.findByUsername(loginPhone).orElse(null);
        if (u == null) {
            u = new SysUser();
            u.setUsername(loginPhone); u.setRealName(p.getName()); u.setRole("PATIENT"); u.setDeptId(p.getDeptId());
            u.setStatus("ACTIVE"); u.setMustChangePwd(false); u.setPhone(loginPhone);
            u.setPassword(new org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder().encode("123456"));
            u = userRepo.save(u);
        }
        p.setUserId(u.getId()); patientRepo.save(p);
        Binding b = new Binding();
        b.setPatientId(p.getId()); b.setDoctorId(p.getDoctorId()); b.setStatus("ACTIVE"); b.setBoundAt(LocalDateTime.now());
        bindingRepo.save(b);
        c.setUsed(true); c.setUsedByUserId(u.getId()); bindCodeRepo.save(c);
        logService.log("BIND", "患者:" + p.getName(), "绑定成功");
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("patientId", p.getId()); m.put("userId", u.getId()); m.put("username", u.getUsername());
        return m;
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
        int[] offsets = {0, 7, 30, 90, 180};
        String[] tps = {"D0", "D7", "D30", "D90", "D180"};
        List<FollowupPlan> out = new ArrayList<>();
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
