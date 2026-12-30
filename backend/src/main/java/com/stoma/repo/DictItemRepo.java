package com.stoma.repo;
import com.stoma.entity.DictItem;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
public interface DictItemRepo extends JpaRepository<DictItem, Long> {
    List<DictItem> findByTypeOrderBySortAsc(String type);
    List<DictItem> findByTypeAndEnabledTrueOrderBySortAsc(String type);
}
