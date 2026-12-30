package com.stoma.repo;
import com.stoma.entity.Assessment;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
public interface AssessmentRepo extends JpaRepository<Assessment, Long> {
    List<Assessment> findByPatientIdOrderByCreatedAtDesc(Long patientId);
}
