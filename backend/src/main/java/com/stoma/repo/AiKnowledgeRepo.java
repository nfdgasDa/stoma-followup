package com.stoma.repo;
import com.stoma.entity.AiKnowledge;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
public interface AiKnowledgeRepo extends JpaRepository<AiKnowledge, Long> {
    List<AiKnowledge> findByStatus(String status);
}
