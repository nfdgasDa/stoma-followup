package com.stoma.repo;
import com.stoma.entity.FollowupPlan;
import org.springframework.data.jpa.repository.JpaRepository;
import java.time.LocalDate;
import java.util.List;
public interface FollowupPlanRepo extends JpaRepository<FollowupPlan, Long> {
    List<FollowupPlan> findByPatientIdOrderByPlanDateAsc(Long patientId);
    List<FollowupPlan> findByPlanDate(LocalDate planDate);
}
