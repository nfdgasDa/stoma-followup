package com.stoma.repo;
import com.stoma.entity.SurveyStage;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;
public interface SurveyStageRepo extends JpaRepository<SurveyStage, Long> {
    List<SurveyStage> findAllByOrderBySortAsc();
    Optional<SurveyStage> findByCode(String code);
}
