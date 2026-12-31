package com.stoma.service;

import org.springframework.stereotype.Service;

import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.util.Base64;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

/** 图形验证码（算术题 SVG），一次性有效 5 分钟（P-01 登录页） */
@Service
public class CaptchaService {
    private static final long TTL_MS = 5 * 60 * 1000L;
    private final SecureRandom random = new SecureRandom();
    private final Map<String, Entry> store = new ConcurrentHashMap<>();

    private record Entry(String answer, long expireAt) {}

    public Map<String, Object> generate() {
        purge();
        int a = random.nextInt(9) + 1;
        int b = random.nextInt(9) + 1;
        boolean plus = random.nextBoolean();
        if (!plus && a < b) { int t = a; a = b; b = t; }
        int answer = plus ? a + b : a - b;
        String question = a + (plus ? " + " : " - ") + b + " = ?";
        String id = UUID.randomUUID().toString().replace("-", "");
        store.put(id, new Entry(String.valueOf(answer), System.currentTimeMillis() + TTL_MS));
        return Map.of("captchaId", id, "question", question, "image", svg(question), "expireSeconds", 300);
    }

    /** 校验并立即失效；id 为空返回 false */
    public boolean verify(String id, String code) {
        if (id == null || id.isBlank() || code == null || code.isBlank()) return false;
        Entry e = store.remove(id);
        if (e == null) return false;
        if (e.expireAt() < System.currentTimeMillis()) return false;
        return e.answer().equals(code.trim());
    }

    private void purge() {
        long now = System.currentTimeMillis();
        store.entrySet().removeIf(en -> en.getValue().expireAt() < now);
    }

    private String svg(String text) {
        int w = 120, h = 40;
        StringBuilder sb = new StringBuilder();
        sb.append("<svg xmlns='http://www.w3.org/2000/svg' width='").append(w).append("' height='").append(h).append("' viewBox='0 0 ").append(w).append(' ').append(h).append("'>");
        sb.append("<rect width='100%' height='100%' fill='#1c1813' rx='6'/>");
        sb.append("<rect x='0.5' y='0.5' width='").append(w - 1).append("' height='").append(h - 1).append("' fill='none' rx='6' stroke='#E4B97E' stroke-opacity='0.18'/>");
        String[] colors = {"#E4B97E", "#C08A46", "#F6DDB4", "#9C7A4A"};
        for (int i = 0; i < 4; i++) {
            int x1 = random.nextInt(w), y1 = random.nextInt(h), x2 = random.nextInt(w), y2 = random.nextInt(h);
            sb.append("<line x1='").append(x1).append("' y1='").append(y1).append("' x2='").append(x2).append("' y2='").append(y2)
              .append("' stroke='").append(colors[random.nextInt(colors.length)]).append("' stroke-opacity='0.3' stroke-width='1'/>");
        }
        for (int i = 0; i < 5; i++) {
            int cx = random.nextInt(w), cy = random.nextInt(h), r = 1 + random.nextInt(2);
            sb.append("<circle cx='").append(cx).append("' cy='").append(cy).append("' r='").append(r).append("' fill='#E4B97E' fill-opacity='0.25'/>");
        }
        sb.append("<text x='50%' y='26' text-anchor='middle' font-family='Consolas,Menlo,monospace' font-size='20' font-weight='700' fill='#F6DDB4' letter-spacing='2'>")
          .append(text.replace("&", "&amp;").replace("<", "&lt;")).append("</text>");
        sb.append("</svg>");
        return "data:image/svg+xml;base64," + Base64.getEncoder().encodeToString(sb.toString().getBytes(StandardCharsets.UTF_8));
    }
}
