package com.stoma.repo;
import com.stoma.entity.EduRead;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;
public interface EduReadRepo extends JpaRepository<EduRead, Long> {
    Optional<EduRead> findByArticleIdAndPatientId(Long articleId, Long patientId);
    List<EduRead> findByPatientId(Long patientId);
    long countByArticleId(Long articleId);
}
