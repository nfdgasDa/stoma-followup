package com.stoma.repo;

import com.stoma.entity.SysConfig;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;

public interface SysConfigRepo extends JpaRepository<SysConfig, Long> {
    Optional<SysConfig> findByCfgKey(String cfgKey);
}
