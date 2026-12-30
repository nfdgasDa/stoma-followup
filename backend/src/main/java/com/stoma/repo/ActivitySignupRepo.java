package com.stoma.repo;
import com.stoma.entity.ActivitySignup;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;
public interface ActivitySignupRepo extends JpaRepository<ActivitySignup, Long> {
    long countByActivityId(Long activityId);
    boolean existsByActivityIdAndPatientId(Long activityId, Long patientId);
    List<ActivitySignup> findByActivityIdOrderByIdAsc(Long activityId);
    List<ActivitySignup> findByPatientIdOrderByIdDesc(Long patientId);
}
