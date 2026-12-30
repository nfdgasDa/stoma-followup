package com.stoma.config;

import com.stoma.entity.Scale;
import com.stoma.entity.ScaleQuestion;
import com.stoma.repo.ScaleQuestionRepo;
import com.stoma.repo.ScaleRepo;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class ScaleInitializer {
    @Bean
    CommandLineRunner initScales(ScaleRepo scaleRepo, ScaleQuestionRepo qRepo) {
        return args -> {
            if (scaleRepo.count() > 0) return;
            seed(scaleRepo, qRepo, "SCALE_D0", "出院前评估量表", "D0", "出院前造口自我护理评估（四维度）", new String[][]{
                {"您是否了解自己的造口类型及护理要点？", "SINGLE", "认知", "[{\"label\":\"完全了解\",\"score\":2},{\"label\":\"部分了解\",\"score\":1},{\"label\":\"不了解\",\"score\":0}]"},
                {"您能否独立完成造口袋更换？", "SINGLE", "自护技能", "[{\"label\":\"能独立完成\",\"score\":2},{\"label\":\"需协助\",\"score\":1},{\"label\":\"完全不会\",\"score\":0}]"},
                {"您对出院后的饮食与活动注意事项是否清楚？", "SINGLE", "知识", "[{\"label\":\"清楚\",\"score\":2},{\"label\":\"部分清楚\",\"score\":1},{\"label\":\"不清楚\",\"score\":0}]"},
                {"您目前对造口护理的信心如何？", "SINGLE", "心理社会", "[{\"label\":\"有信心\",\"score\":2},{\"label\":\"一般\",\"score\":1},{\"label\":\"没信心\",\"score\":0}]"}
            });
            seed(scaleRepo, qRepo, "SCALE_D7", "健康教育效果量表", "D7", "出院一周宣教效果与并发症识别", new String[][]{
                {"您是否掌握造口周围皮肤的观察方法？", "SINGLE", "认知", "[{\"label\":\"掌握\",\"score\":2},{\"label\":\"部分掌握\",\"score\":1},{\"label\":\"未掌握\",\"score\":0}]"},
                {"出现哪些情况需要立即就医？", "MULTI", "知识", "[{\"label\":\"造口发黑\",\"score\":1,\"warning\":true},{\"label\":\"大出血\",\"score\":1,\"warning\":true},{\"label\":\"造口周围红肿渗液\",\"score\":1},{\"label\":\"轻微异味\",\"score\":0}]"},
                {"您是否按医嘱进行造口护理？", "SINGLE", "行为", "[{\"label\":\"每天按时\",\"score\":2},{\"label\":\"偶尔\",\"score\":1},{\"label\":\"基本没有\",\"score\":0}]"}
            });
            seed(scaleRepo, qRepo, "SCALE_D30", "自我护理能力量表", "D30", "出院一个月自我护理能力评估", new String[][]{
                {"您能否独立完成造口袋更换与排空？", "SINGLE", "自护技能", "[{\"label\":\"完全独立\",\"score\":2},{\"label\":\"需协助\",\"score\":1},{\"label\":\"不能\",\"score\":0}]"},
                {"您是否出现造口周围皮肤问题？", "SINGLE", "身体状况", "[{\"label\":\"无\",\"score\":2},{\"label\":\"轻微\",\"score\":1},{\"label\":\"明显\",\"score\":0}]"},
                {"您是否掌握饮食注意事项？", "SINGLE", "知识", "[{\"label\":\"掌握\",\"score\":2},{\"label\":\"部分掌握\",\"score\":1},{\"label\":\"未掌握\",\"score\":0}]"},
                {"您是否恢复日常社交活动？", "SINGLE", "心理社会", "[{\"label\":\"已恢复\",\"score\":2},{\"label\":\"部分恢复\",\"score\":1},{\"label\":\"未恢复\",\"score\":0}]"}
            });
            seed(scaleRepo, qRepo, "SCALE_D90", "心理社会量表", "D90", "出院三个月心理与社会适应评估", new String[][]{
                {"您对目前的生活状态是否满意？", "SINGLE", "心理", "[{\"label\":\"满意\",\"score\":2},{\"label\":\"一般\",\"score\":1},{\"label\":\"不满意\",\"score\":0}]"},
                {"您是否愿意向他人谈及自己的造口？", "SINGLE", "社会", "[{\"label\":\"愿意\",\"score\":2},{\"label\":\"看情况\",\"score\":1},{\"label\":\"不愿意\",\"score\":0}]"},
                {"您是否有焦虑、低落等情绪？", "SINGLE", "心理", "[{\"label\":\"没有\",\"score\":2},{\"label\":\"偶尔\",\"score\":1},{\"label\":\"经常\",\"score\":0}]"},
                {"您是否坚持规律作息与适度运动？", "SINGLE", "行为", "[{\"label\":\"坚持\",\"score\":2},{\"label\":\"偶尔\",\"score\":1},{\"label\":\"没有\",\"score\":0}]"}
            });
            seed(scaleRepo, qRepo, "SCALE_D180", "原发病监测量表", "D180", "出院六个月原发病与并发症监测", new String[][]{
                {"您近期体重是否明显下降？", "SINGLE", "身体状况", "[{\"label\":\"没有\",\"score\":2},{\"label\":\"轻微下降\",\"score\":1},{\"label\":\"明显下降\",\"score\":0}]"},
                {"您是否出现腹痛、呕吐、停止排气排便等情况？", "SINGLE", "预警", "[{\"label\":\"没有\",\"score\":2},{\"label\":\"偶尔\",\"score\":1},{\"label\":\"有\",\"score\":0,\"warning\":true}]"},
                {"您是否按时复查？", "SINGLE", "依从性", "[{\"label\":\"按时复查\",\"score\":2},{\"label\":\"推迟\",\"score\":1},{\"label\":\"未复查\",\"score\":0}]"},
                {"您对后续康复计划是否清楚？", "SINGLE", "认知", "[{\"label\":\"清楚\",\"score\":2},{\"label\":\"部分\",\"score\":1},{\"label\":\"不清楚\",\"score\":0}]"}
            });
        };
    }
    private void seed(ScaleRepo scaleRepo, ScaleQuestionRepo qRepo, String code, String name, String tp, String desc, String[][] qs) {
        Scale s = new Scale(); s.setCode(code); s.setName(name); s.setTimepoint(tp); s.setDescription(desc); s.setEnabled(true);
        int total = 0; for (String[] q : qs) total += maxOf(q[3]);
        s.setMaxScore(total); s = scaleRepo.save(s);
        int seq = 1;
        for (String[] q : qs) {
            ScaleQuestion sq = new ScaleQuestion(); sq.setScaleId(s.getId()); sq.setSeq(seq++); sq.setContent(q[0]); sq.setType(q[1]); sq.setDimension(q[2]); sq.setOptions(q[3]); sq.setMaxScore(maxOf(q[3])); sq.setEnabled(true);
            qRepo.save(sq);
        }
    }
    private int maxOf(String options) {
        java.util.regex.Matcher m = java.util.regex.Pattern.compile("\"score\":(\\d+)").matcher(options);
        int sum = 0; while (m.find()) sum += Integer.parseInt(m.group(1)); return Math.max(sum, 2);
    }
}
