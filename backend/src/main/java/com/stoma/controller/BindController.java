package com.stoma.controller;

import com.stoma.common.ApiResult;
import com.stoma.config.AuthContext;
import com.stoma.service.PatientService;
import org.springframework.web.bind.annotation.*;
import java.util.*;

/** 医护扫码确认绑定：患者端出示绑定码，医生/护士预览并确认，形成一对一绑定 */
@RestController
@RequestMapping("/api/bind")
public class BindController {
    private final PatientService patientService;
    public BindController(PatientService patientService) { this.patientService = patientService; }

    private void requireStaff() {
        String r = AuthContext.require().getRole();
        if (!"HEAD".equals(r) && !"DOCTOR".equals(r)) throw new com.stoma.common.BizException(403, "无权限：仅医护可操作");
    }

    @GetMapping("/preview")
    public ApiResult<Map<String, Object>> preview(@RequestParam String code) {
        requireStaff();
        return ApiResult.ok(patientService.previewBindCode(code));
    }

    @PostMapping("/confirm")
    public ApiResult<Map<String, Object>> confirm(@RequestBody Map<String, Object> body) {
        requireStaff();
        return ApiResult.ok(patientService.confirmBind(body.get("code") == null ? null : String.valueOf(body.get("code"))));
    }
}
