package com.stoma.config;

import org.springframework.stereotype.Component;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

@Component
public class TokenStore {
    private final Map<String, Long> tokens = new ConcurrentHashMap<>();
    public String issue(Long userId) {
        String t = UUID.randomUUID().toString().replace("-", "");
        tokens.put(t, userId);
        return t;
    }
    public Long resolve(String token) { return token == null ? null : tokens.get(token); }
    public void revoke(String token) { if (token != null) tokens.remove(token); }
}
