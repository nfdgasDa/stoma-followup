package com.stoma.service;

import com.stoma.common.BizException;
import com.stoma.entity.Scale;
import com.stoma.entity.ScaleQuestion;
import com.stoma.entity.SysConfig;
import com.stoma.repo.ScaleQuestionRepo;
import com.stoma.repo.ScaleRepo;
import com.stoma.repo.SysConfigRepo;
import org.springframework.stereotype.Service;

import java.util.*;

/** 评分规则与时点—量表映射（管理端 P-11） */
@Service
public class RuleService {
    public static final List<String> TIMEPOINTS = List.of("D0", "D7", "D30", "D90", "D180");
    private final SysConfigRepo configRepo;
    private final ScaleRepo scaleRepo;
    private final ScaleQuestionRepo questionRepo;
    private final LogService logService;

    public RuleService(SysConfigRepo configRepo, ScaleRepo scaleRepo, ScaleQuestionRepo questionRepo, LogService logService) {
        this.configRepo = configRepo; this.scaleRepo = scaleRepo; this.questionRepo = questionRepo; this.logService = logService;
    }

    public double passRate() { return getDouble("rule.passRate", 0.8); }
    public double warnRate() { return getDouble("rule.warnRate", 0.6); }

    private double getDouble(String key, double def) {
        try {
            return configRepo.findByCfgKey(key).map(c -> Double.parseDouble(c.getCfgValue())).orElse(def);
        } catch (Exception e) { return def; }
    }

    public Map<String, Object> rules() {
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("passRate", passRate());
        out.put("warnRate", warnRate());
        List<Map<String, Object>> mappings = new ArrayList<>();
        for (String tp : TIMEPOINTS) {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("timepoint", tp);
            Scale s = scaleRepo.findByCode("SCALE_" + tp).orElse(null);
            if (s != null) {
                List<ScaleQuestion> qs = questionRepo.findByScaleIdOrderBySeqAsc(s.getId());
                m.put("scaleId", s.getId()); m.put("scaleName", s.getName()); m.put("code", s.getCode());
                m.put("maxScore", s.getMaxScore()); m.put("questionCount", qs.size());
                m.put("enabled", s.getEnabled());
                List<String> symptoms = new ArrayList<>();
                for (ScaleQuestion q : qs) {
                    String opts = q.getOptions();
                    if (opts == null || !opts.contains("\"warning\":true")) continue;
                    java.util.regex.Matcher mat = java.util.regex.Pattern.compile("\\{\"label\":\"([^\"]+)\"[^}]*\"warning\":true[^}]*\\}").matcher(opts);
                    while (mat.find()) symptoms.add(q.getContent() + "：" + mat.group(1));
                }
                m.put("warningSymptoms", symptoms);
            }
            mappings.add(m);
        }
        out.put("mappings", mappings);
        return out;
    }

    public Map<String, Object> update(double passRate, double warnRate) {
        if (passRate <= 0 || passRate > 1) throw new BizException("达标线须在 0~1 之间");
        if (warnRate <= 0 || warnRate >= passRate) throw new BizException("预警阈值须大于 0 且小于达标线");
        save("rule.passRate", String.valueOf(passRate), "掌握率达标线（良好/一般分界）");
        save("rule.warnRate", String.valueOf(warnRate), "掌握率预警阈值（低于则生成预警）");
        logService.log("UPDATE", "评分规则", "达标线=" + passRate + ", 预警阈值=" + warnRate);
        return rules();
    }

    private void save(String key, String value, String remark) {
        SysConfig c = configRepo.findByCfgKey(key).orElseGet(() -> new SysConfig(key, value, remark));
        c.setCfgValue(value); c.setRemark(remark);
        configRepo.save(c);
    }
}
