package com.stoma.repo;
import com.stoma.entity.SurveyQuestion;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
public interface SurveyQuestionRepo extends JpaRepository<SurveyQuestion, Long> {
    List<SurveyQuestion> findByEnabledTrueOrderBySeqAsc();
    List<SurveyQuestion> findAllByOrderBySeqAsc();
}
