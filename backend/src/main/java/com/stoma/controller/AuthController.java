package com.stoma.controller;

import com.stoma.common.ApiResult;
import com.stoma.config.AuthContext;
import com.stoma.config.TokenStore;
import com.stoma.entity.SysUser;
import com.stoma.service.AuthService;
import com.stoma.service.CaptchaService;
import com.stoma.service.PermissionService;
import com.stoma.common.BizException;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.web.bind.annotation.*;
import java.util.HashMap;
import java.util.Map;

@RestController
@RequestMapping("/api/auth")
public class AuthController {
    private final AuthService authService;
    private final TokenStore tokenStore;
    private final PermissionService permService;
    private final CaptchaService captchaService;
    public AuthController(AuthService authService, TokenStore tokenStore, PermissionService permService, CaptchaService captchaService) { this.authService = authService; this.tokenStore = tokenStore; this.permService = permService; this.captchaService = captchaService; }
    /** 图形验证码：返回 captchaId、题干文本与 SVG 图片（data URI），5 分钟内一次性有效 */
    @GetMapping("/captcha")
    public ApiResult<Map<String, Object>> captcha() { return ApiResult.ok(captchaService.generate()); }
    @PostMapping("/login")
    public ApiResult<Map<String, Object>> login(@RequestBody Map<String, String> body) {
        String captchaId = body.get("captchaId");
        if (captchaId != null && !captchaId.isBlank()) {
            if (!captchaService.verify(captchaId, body.get("captchaCode"))) throw new BizException(400, "验证码错误或已过期，请刷新后重试");
        }
        SysUser u = authService.login(body.get("username"), body.get("password"));
        Map<String, Object> data = new HashMap<>();
        data.put("token", authService.issue(u));
        data.put("user", viewWithPerms(u));
        return ApiResult.ok(data);
    }
    @PostMapping("/logout")
    public ApiResult<Void> logout(HttpServletRequest req) {
        tokenStore.revoke((String) req.getAttribute("token"));
        return ApiResult.ok();
    }
    @GetMapping("/me")
    public ApiResult<Map<String, Object>> me() { return ApiResult.ok(viewWithPerms(AuthContext.require())); }
    private Map<String, Object> viewWithPerms(SysUser u) {
        Map<String, Object> m = view(u);
        m.put("permissions", permService.permissionsFor(u.getRole()));
        return m;
    }
    @PostMapping("/change-password")
    public ApiResult<Void> changePwd(@RequestBody Map<String, String> body) {
        authService.changePassword(AuthContext.require(), body.get("oldPassword"), body.get("newPassword"));
        return ApiResult.ok();
    }
    public static Map<String, Object> view(SysUser u) {
        Map<String, Object> m = new HashMap<>();
        m.put("id", u.getId()); m.put("username", u.getUsername()); m.put("realName", u.getRealName());
        m.put("role", u.getRole()); m.put("deptId", u.getDeptId()); m.put("mustChangePwd", u.getMustChangePwd());
        return m;
    }
}
