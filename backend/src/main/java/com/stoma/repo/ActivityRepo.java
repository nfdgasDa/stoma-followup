package com.stoma.repo;
import com.stoma.entity.Activity;
import org.springframework.data.jpa.repository.JpaRepository;
public interface ActivityRepo extends JpaRepository<Activity, Long> {}
