package com.stoma.repo;
import com.stoma.entity.DischargeEdu;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
public interface DischargeEduRepo extends JpaRepository<DischargeEdu, Long> {
    List<DischargeEdu> findByPatientIdOrderByTaughtAtDesc(Long patientId);
    List<DischargeEdu> findByRetellResultAndRecheckDoneFalse(String retellResult);
}
