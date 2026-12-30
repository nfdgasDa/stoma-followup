package com.stoma.repo;
import com.stoma.entity.FollowupRecord;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;
public interface FollowupRecordRepo extends JpaRepository<FollowupRecord, Long> {
    Optional<FollowupRecord> findByPlanId(Long planId);
    List<FollowupRecord> findByPatientIdOrderByCreatedAtAsc(Long patientId);
    boolean existsByScaleId(Long scaleId);
}
