package com.stoma.config;

import com.stoma.entity.SysUser;
import com.stoma.repo.SysUserRepo;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;
import java.io.IOException;

@Component
public class AuthFilter extends OncePerRequestFilter {
    private final TokenStore tokenStore;
    private final SysUserRepo userRepo;
    public AuthFilter(TokenStore tokenStore, SysUserRepo userRepo) { this.tokenStore = tokenStore; this.userRepo = userRepo; }
    @Override
    protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res, FilterChain chain) throws ServletException, IOException {
        String auth = req.getHeader("Authorization");
        String token = auth != null && auth.startsWith("Bearer ") ? auth.substring(7) : null;
        if (token != null) {
            Long uid = tokenStore.resolve(token);
            if (uid != null) {
                SysUser u = userRepo.findById(uid).orElse(null);
                if (u != null && "ACTIVE".equals(u.getStatus())) {
                    req.setAttribute("currentUser", u);
                    req.setAttribute("token", token);
                    org.springframework.security.core.context.SecurityContextHolder.getContext().setAuthentication(
                        new org.springframework.security.authentication.UsernamePasswordAuthenticationToken(
                            u, null, java.util.List.of(new org.springframework.security.core.authority.SimpleGrantedAuthority("ROLE_" + u.getRole()))));
                }
            }
        }
        try { chain.doFilter(req, res); } finally { org.springframework.security.core.context.SecurityContextHolder.clearContext(); }
    }
}
