package com.stoma.repo;
import com.stoma.entity.EduArticle;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
public interface EduArticleRepo extends JpaRepository<EduArticle, Long> {
    List<EduArticle> findByStatusOrderByPinnedDescPublishedAtDesc(String status);
    List<EduArticle> findByPinnedTrue();
}
