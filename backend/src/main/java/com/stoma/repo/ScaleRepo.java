package com.stoma.repo;
import com.stoma.entity.Scale;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;
public interface ScaleRepo extends JpaRepository<Scale, Long> {
    List<Scale> findByEnabledTrue();
    Optional<Scale> findByCode(String code);
}
