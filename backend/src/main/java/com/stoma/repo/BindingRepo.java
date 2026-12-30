package com.stoma.repo;
import com.stoma.entity.Binding;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;
public interface BindingRepo extends JpaRepository<Binding, Long> {
    Optional<Binding> findFirstByPatientIdAndStatus(Long patientId, String status);
    List<Binding> findByPatientIdOrderByIdDesc(Long patientId);
}
