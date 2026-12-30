package com.stoma.repo;
import com.stoma.entity.BindCode;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;
public interface BindCodeRepo extends JpaRepository<BindCode, Long> {
    Optional<BindCode> findTopByPatientIdOrderByIdDesc(Long patientId);
    Optional<BindCode> findByCode(String code);
    List<BindCode> findByPatientIdAndUsedFalse(Long patientId);
}
