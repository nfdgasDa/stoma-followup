package com.stoma.repo;
import com.stoma.entity.SurgeryInfo;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;
public interface SurgeryInfoRepo extends JpaRepository<SurgeryInfo, Long> {
    Optional<SurgeryInfo> findByPatientId(Long patientId);
}
