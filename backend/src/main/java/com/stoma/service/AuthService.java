package com.stoma.service;

import com.stoma.common.BizException;
import com.stoma.config.TokenStore;
import com.stoma.entity.SysUser;
import com.stoma.repo.SysUserRepo;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

@Service
public class AuthService {
    private final SysUserRepo userRepo;
    private final PasswordEncoder encoder;
    private final TokenStore tokenStore;
    private final LogService logService;
    public AuthService(SysUserRepo userRepo, PasswordEncoder encoder, TokenStore tokenStore, LogService logService) {
        this.userRepo = userRepo; this.encoder = encoder; this.tokenStore = tokenStore; this.logService = logService;
    }
    public SysUser login(String username, String password) {
        SysUser u = userRepo.findByUsername(username).orElse(null);
        if (u == null) throw new BizException(400, "账号或密码错误");
        java.time.LocalDateTime now = java.time.LocalDateTime.now();
        if (u.getLockedUntil() != null && u.getLockedUntil().isAfter(now)) {
            logService.log("LOGIN", "用户:" + username, "账号锁定中，拒绝登录");
            throw new BizException(400, "账号已锁定，请10分钟后重试或联系管理员解锁");
        }
        if (!encoder.matches(password, u.getPassword())) {
            int fc = (u.getFailCount() == null ? 0 : u.getFailCount()) + 1;
            if (fc >= 5) {
                u.setFailCount(0); u.setLockedUntil(now.plusMinutes(10)); userRepo.save(u);
                logService.log("LOGIN", "用户:" + username, "连续5次密码错误，锁定10分钟");
                throw new BizException(400, "账号已锁定，请10分钟后重试或联系管理员解锁");
            }
            u.setFailCount(fc); userRepo.save(u);
            logService.log("LOGIN", "用户:" + username, "密码错误(" + fc + "/5)");
            throw new BizException(400, "账号或密码错误");
        }
        if ("DISABLED".equals(u.getStatus())) throw new BizException(400, "账号已停用");
        if (u.getFailCount() != null && u.getFailCount() != 0 || u.getLockedUntil() != null) {
            u.setFailCount(0); u.setLockedUntil(null); userRepo.save(u);
        }
        com.stoma.config.AuthContext.set(u); // 登录时尚无 token，先写入当前请求上下文，保证登录日志记录真实操作人
        logService.log("LOGIN", "用户:" + username, "成功");
        return u;
    }
    public String issue(SysUser u) { return tokenStore.issue(u.getId()); }
    public void changePassword(SysUser u, String oldPwd, String newPwd) {
        if (!encoder.matches(oldPwd, u.getPassword())) throw new BizException(400, "原密码错误");
        if (newPwd == null || newPwd.length() < 6) throw new BizException(400, "新密码长度不少于6位");
        u.setPassword(encoder.encode(newPwd));
        u.setMustChangePwd(false);
        userRepo.save(u);
        logService.log("CHANGE_PWD", "用户:" + u.getUsername(), "成功");
    }
}
