package com.stoma.repo;
import com.stoma.entity.SurveyPush;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;
public interface SurveyPushRepo extends JpaRepository<SurveyPush, Long> {
    List<SurveyPush> findByPatientIdOrderByIdDesc(Long patientId);
    Optional<SurveyPush> findByPatientId(Long patientId);
    List<SurveyPush> findByStatus(String status);
}
