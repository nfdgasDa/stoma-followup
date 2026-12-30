package com.stoma.service;

import com.stoma.config.AuthContext;
import com.stoma.entity.OperationLog;
import com.stoma.entity.SysUser;
import com.stoma.repo.OperationLogRepo;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.stereotype.Service;
import java.time.LocalDateTime;

@Service
public class LogService {
    private final OperationLogRepo repo;
    private final HttpServletRequest request;
    public LogService(OperationLogRepo repo, HttpServletRequest request) { this.repo = repo; this.request = request; }
    public void log(String type, String target, String result) {
        SysUser u = AuthContext.get();
        OperationLog l = new OperationLog();
        l.setUserId(u == null ? null : u.getId());
        l.setUserName(u == null ? "anonymous" : u.getUsername());
        l.setType(type); l.setTarget(target); l.setResult(result);
        l.setIp(request.getRemoteAddr());
        l.setCreatedAt(LocalDateTime.now());
        repo.save(l);
    }
}
