package com.stoma.repo;
import com.stoma.entity.ScaleQuestion;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
public interface ScaleQuestionRepo extends JpaRepository<ScaleQuestion, Long> {
    List<ScaleQuestion> findByScaleIdOrderBySeqAsc(Long scaleId);
    List<ScaleQuestion> findByScaleIdAndEnabledTrueOrderBySeqAsc(Long scaleId);
    boolean existsByScaleId(Long scaleId);
}
