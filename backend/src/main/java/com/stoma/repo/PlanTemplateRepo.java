package com.stoma.repo;
import com.stoma.entity.PlanTemplate;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
public interface PlanTemplateRepo extends JpaRepository<PlanTemplate, Long> {
    List<PlanTemplate> findByEnabledTrueOrderByOffsetDaysAsc();
    List<PlanTemplate> findAllByOrderByOffsetDaysAsc();
}
