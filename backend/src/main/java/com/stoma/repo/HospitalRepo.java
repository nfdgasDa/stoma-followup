package com.stoma.repo;
import com.stoma.entity.Hospital;
import org.springframework.data.jpa.repository.JpaRepository;
public interface HospitalRepo extends JpaRepository<Hospital, Long> {}
