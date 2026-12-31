package com.stoma.controller;

import com.stoma.common.ApiResult;
import com.stoma.common.BizException;
import com.stoma.entity.Department;
import com.stoma.entity.Hospital;
import com.stoma.entity.SysUser;
import com.stoma.repo.DepartmentRepo;
import com.stoma.repo.HospitalRepo;
import com.stoma.repo.SysUserRepo;
import com.stoma.service.PatientService;
import org.springframework.web.bind.annotation.*;
import java.util.*;

/** 患者扫描医护人员个人二维码注册：公开接口，无需登录 */
@RestController
@RequestMapping("/api/patient/register")
public class RegisterController {
    private final SysUserRepo userRepo;
    private final DepartmentRepo deptRepo;
    private final HospitalRepo hospitalRepo;
    private final PatientService patientService;
    public RegisterController(SysUserRepo userRepo, DepartmentRepo deptRepo, HospitalRepo hospitalRepo, PatientService patientService) {
        this.userRepo = userRepo; this.deptRepo = deptRepo; this.hospitalRepo = hospitalRepo; this.patientService = patientService;
    }
    private SysUser validStaff(Long id, String token) {
        SysUser u = userRepo.findById(id).orElseThrow(() -> new BizException("医护人员不存在或二维码已失效"));
        if ("PATIENT".equals(u.getRole()) || !"ACTIVE".equals(u.getStatus())) throw new BizException("该医护人员账号不可用，请联系医院");
        if (u.getQrToken() == null || token == null || !u.getQrToken().equals(token)) throw new BizException("二维码已失效，请向医护人员索取最新二维码");
        return u;
    }
    @GetMapping("/staff/{id}")
    public ApiResult<Map<String, Object>> staffInfo(@PathVariable Long id, @RequestParam(required = false) String t) {
        SysUser u = validStaff(id, t);
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", u.getId()); m.put("name", u.getRealName()); m.put("title", u.getTitle()); m.put("role", u.getRole());
        Department d = u.getDeptId() == null ? null : deptRepo.findById(u.getDeptId()).orElse(null);
        m.put("deptName", d == null ? null : d.getName());
        Hospital h = d == null || d.getHospitalId() == null ? null : hospitalRepo.findById(d.getHospitalId()).orElse(null);
        m.put("hospitalName", h == null ? null : h.getName());
        return ApiResult.ok(m);
    }
    @PostMapping
    public ApiResult<Map<String, Object>> register(@RequestBody Map<String, Object> body) {
        if (body.get("staffId") == null) throw new BizException("缺少医护人员编号");
        Long staffId;
        try { staffId = Long.valueOf(String.valueOf(body.get("staffId"))); } catch (Exception e) { throw new BizException("缺少或非法的医护编号"); }
        validStaff(staffId, body.get("t") == null ? null : String.valueOf(body.get("t")));
        return ApiResult.ok(patientService.registerByStaffQr(body));
    }
}
