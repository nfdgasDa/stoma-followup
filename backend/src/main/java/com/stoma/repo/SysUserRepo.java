package com.stoma.repo;

import com.stoma.entity.SysUser;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface SysUserRepo extends JpaRepository<SysUser, Long> {
    Optional<SysUser> findByUsername(String username);
    boolean existsByUsername(String username);
    List<SysUser> findByDeptId(Long deptId);
}
