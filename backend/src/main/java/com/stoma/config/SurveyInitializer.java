package com.stoma.config;

import com.stoma.entity.SurveyOption;
import com.stoma.entity.SurveyQuestion;
import com.stoma.repo.SurveyOptionRepo;
import com.stoma.repo.SurveyQuestionRepo;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class SurveyInitializer {
    @Bean
    CommandLineRunner initSurvey(SurveyQuestionRepo qRepo, SurveyOptionRepo oRepo) {
        return args -> {
            if (qRepo.count() > 0) return;
            seed(qRepo, oRepo, 1, "您对本次造口随访服务的整体满意度", true);
            seed(qRepo, oRepo, 2, "医护人员解答您问题的及时性", true);
            seed(qRepo, oRepo, 3, "医护人员的服务态度", true);
            seed(qRepo, oRepo, 4, "健康宣教内容的实用性", true);
            seed(qRepo, oRepo, 5, "随访流程的便捷性", true);
            SurveyQuestion q6 = new SurveyQuestion();
            q6.setSeq(6); q6.setTitle("您对随访服务的意见与建议"); q6.setType("TEXT"); q6.setEnabled(true);
            qRepo.save(q6);
        };
    }
    private void seed(SurveyQuestionRepo qRepo, SurveyOptionRepo oRepo, int seq, String title, boolean single) {
        SurveyQuestion q = new SurveyQuestion();
        q.setSeq(seq); q.setTitle(title); q.setType("SINGLE"); q.setEnabled(true);
        q = qRepo.save(q);
        String[] labels = {"非常满意", "满意", "一般", "不满意", "非常不满意"};
        int[] scores = {5, 4, 3, 2, 1};
        for (int i = 0; i < labels.length; i++) {
            SurveyOption o = new SurveyOption();
            o.setQuestionId(q.getId()); o.setSeq(i + 1); o.setLabel(labels[i]); o.setScore(scores[i]);
            oRepo.save(o);
        }
    }
}
