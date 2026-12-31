package com.stoma.repo;
import com.stoma.entity.EduPush;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
public interface EduPushRepo extends JpaRepository<EduPush, Long> {
    List<EduPush> findByArticleId(Long articleId);
    List<EduPush> findByPatientIdOrderByIdDesc(Long patientId);
    boolean existsByArticleIdAndPatientId(Long articleId, Long patientId);
    long countByArticleId(Long articleId);
}
