package com.stoma.config;

import com.stoma.entity.SysUser;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

public class AuthContext {
    private static final String ATTR = "currentUser";
    public static void set(SysUser u) {
        ServletRequestAttributes ra = (ServletRequestAttributes) RequestContextHolder.getRequestAttributes();
        if (ra != null) ra.getRequest().setAttribute(ATTR, u);
    }
    public static SysUser get() {
        ServletRequestAttributes ra = (ServletRequestAttributes) RequestContextHolder.getRequestAttributes();
        return ra == null ? null : (SysUser) ra.getRequest().getAttribute(ATTR);
    }
    public static SysUser require() {
        SysUser u = get();
        if (u == null) throw new com.stoma.common.BizException(401, "未登录");
        return u;
    }
    public static boolean isHead() { SysUser u = get(); return u != null && "HEAD".equals(u.getRole()); }
}
