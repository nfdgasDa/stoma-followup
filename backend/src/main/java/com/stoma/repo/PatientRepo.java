package com.stoma.repo;
import com.stoma.entity.Patient;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;
public interface PatientRepo extends JpaRepository<Patient, Long> {
    Optional<Patient> findByInpatientNoAndDeptId(String inpatientNo, Long deptId);
    Optional<Patient> findFirstByPhoneAndInpatientNoOrderByIdDesc(String phone, String inpatientNo);
    List<Patient> findByDoctorId(Long doctorId);
}
