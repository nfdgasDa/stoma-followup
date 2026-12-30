package com.stoma.repo;
import com.stoma.entity.WarningRecord;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
public interface WarningRecordRepo extends JpaRepository<WarningRecord, Long> {
    List<WarningRecord> findByStatus(String status);
    List<WarningRecord> findByPatientId(Long patientId);
    boolean existsByRecordId(Long recordId);
}
