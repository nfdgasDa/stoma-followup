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
        if (u == null || !encoder.matches(password, u.getPassword())) throw new BizException(400, "账号或密码错误");
        if ("DISABLED".equals(u.getStatus())) throw new BizException(400, "账号已停用");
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
