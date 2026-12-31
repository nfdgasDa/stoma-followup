package com.stoma.service;

import com.stoma.common.BizException;
import com.stoma.config.AuthContext;
import com.stoma.entity.RolePermission;
import com.stoma.entity.SysUser;
import com.stoma.repo.RolePermissionRepo;
import jakarta.annotation.PostConstruct;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;

/** RBAC：角色—菜单 / 操作权限（管理端 P-07） */
@Service
public class PermissionService {
    private final RolePermissionRepo repo;
    private final LogService logService;

    public static final List<String[]> MENUS = List.of(
            new String[]{"dashboard", "工作台 / 统计概览"},
            new String[]{"patients", "患者管理"},
            new String[]{"bind", "扫码绑定"},
            new String[]{"followups", "随访执行"},
            new String[]{"warnings", "预警处理"},
            new String[]{"scales", "随访量表"},
            new String[]{"edu", "健康宣教"},
            new String[]{"tickets", "人工咨询工单"},
            new String[]{"ai", "AI 知识库与配置"},
            new String[]{"activities", "公益活动"},
            new String[]{"survey", "满意度与报告"},
            new String[]{"system", "系统管理"}
    );
    public static final List<String[]> OPS = List.of(
            new String[]{"patient:edit", "患者建档与档案编辑"},
            new String[]{"bind:confirm", "绑定确认"},
            new String[]{"followup:execute", "随访执行与补录"},
            new String[]{"warning:handle", "预警处理"},
            new String[]{"ticket:reply", "工单回复"},
            new String[]{"survey:push", "满意度问卷推送"},
            new String[]{"activity:signup", "活动报名名单与导出"},
            new String[]{"scale:manage", "量表与评分规则维护"},
            new String[]{"edu:manage", "健康宣教内容维护"},
            new String[]{"ai:manage", "AI 配置与知识库维护"},
            new String[]{"survey:manage", "满意度问卷题目维护"},
            new String[]{"activity:manage", "公益活动发布与管理"},
            new String[]{"user:manage", "账号与医护维护"},
            new String[]{"org:manage", "医院与科室维护"},
            new String[]{"dict:manage", "数据字典维护"},
            new String[]{"role:manage", "角色与权限配置"},
            new String[]{"log:view", "操作日志查看"}
    );
    public static final Map<String, String> ROLE_LABELS = Map.of("HEAD", "科室负责人", "DOCTOR", "医护", "PATIENT", "患者");

    private static final List<String> DOCTOR_DEFAULT_MENUS = List.of("dashboard", "patients", "bind", "followups", "warnings", "scales", "edu", "tickets", "ai", "activities", "survey");
    private static final List<String> DOCTOR_DEFAULT_OPS = List.of("patient:edit", "bind:confirm", "followup:execute", "warning:handle", "ticket:reply", "survey:push", "activity:signup");

    public PermissionService(RolePermissionRepo repo, LogService logService) {
        this.repo = repo;
        this.logService = logService;
    }

    @PostConstruct
    public void init() {
        if (repo.count() > 0) return;
        for (String m : DOCTOR_DEFAULT_MENUS) repo.save(new RolePermission("DOCTOR", "MENU", m));
        for (String o : DOCTOR_DEFAULT_OPS) repo.save(new RolePermission("DOCTOR", "OP", o));
    }

    private String norm(String role) { return "STAFF".equals(role) ? "DOCTOR" : role; }

    public static List<String> allMenus() { return MENUS.stream().map(m -> m[0]).toList(); }
    public static List<String> allOps() { return OPS.stream().map(m -> m[0]).toList(); }
    public static List<String> allCodes() {
        List<String> all = new ArrayList<>(allMenus()); all.addAll(allOps()); return all;
    }

    public List<String> permissionsFor(String role) {
        String r = norm(role);
        if ("HEAD".equals(r)) return allCodes();
        if (!"DOCTOR".equals(r)) return List.of();
        return repo.findByRole("DOCTOR").stream().map(RolePermission::getPermCode).toList();
    }

    public boolean can(String op) {
        SysUser u = AuthContext.get();
        if (u == null) return false;
        if ("HEAD".equals(u.getRole())) return true;
        return permissionsFor(u.getRole()).contains(op);
    }

    public void require(String op) {
        if (can(op)) return;
        logService.log("AUTH", "越权操作:" + op, "拒绝");
        throw new BizException(403, "无权限：缺少操作权限（" + op + "）");
    }

    public Map<String, Object> rolesView() {
        Map<String, Object> out = new LinkedHashMap<>();
        List<Map<String, Object>> roles = new ArrayList<>();
        for (String r : List.of("HEAD", "DOCTOR", "PATIENT")) {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("role", r); m.put("label", ROLE_LABELS.get(r));
            m.put("permissions", permissionsFor(r));
            roles.add(m);
        }
        out.put("roles", roles);
        Map<String, Object> catalog = new LinkedHashMap<>();
        catalog.put("menus", MENUS.stream().map(a -> Map.of("code", a[0], "label", a[1])).toList());
        catalog.put("ops", OPS.stream().map(a -> Map.of("code", a[0], "label", a[1])).toList());
        out.put("catalog", catalog);
        return out;
    }

    @Transactional
    public void updateRole(String role, List<String> perms) {
        String r = norm(role);
        if (!"HEAD".equals(r) && !"DOCTOR".equals(r) && !"PATIENT".equals(r)) throw new BizException("角色不存在");
        List<String> all = allCodes();
        List<String> clean = perms == null ? List.of() : perms.stream().filter(all::contains).distinct().toList();
        if ("HEAD".equals(r)) {
            // 科室负责人不可失去自身管理入口
            if (!clean.contains("system") || !clean.contains("role:manage") || !clean.contains("user:manage"))
                throw new BizException("科室负责人必须保留系统管理与权限配置入口");
            return;
        }
        repo.deleteByRole(r);
        repo.flush();
        for (String p : clean) {
            String type = allMenus().contains(p) ? "MENU" : "OP";
            repo.save(new RolePermission(r, type, p));
        }
        logService.log("ROLE_PERM", "角色:" + ROLE_LABELS.get(r), "权限变更:" + String.join(",", clean));
    }
}
