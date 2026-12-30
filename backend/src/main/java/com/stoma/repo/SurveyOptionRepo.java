package com.stoma.repo;
import com.stoma.entity.SurveyOption;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
public interface SurveyOptionRepo extends JpaRepository<SurveyOption, Long> {
    List<SurveyOption> findByQuestionIdOrderBySeqAsc(Long questionId);
    void deleteByQuestionId(Long questionId);
}
