package com.stoma.repo;
import com.stoma.entity.OperationLog;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.time.LocalDateTime;
import java.util.List;
public interface OperationLogRepo extends JpaRepository<OperationLog, Long> {
    @Query("select l from OperationLog l where (:userName is null or l.userName like %:userName%) and (:type is null or l.type = :type) and (:from is null or l.createdAt >= :from) and (:to is null or l.createdAt <= :to) order by l.id desc")
    List<OperationLog> search(@Param("userName") String userName, @Param("type") String type, @Param("from") LocalDateTime from, @Param("to") LocalDateTime to);
}
