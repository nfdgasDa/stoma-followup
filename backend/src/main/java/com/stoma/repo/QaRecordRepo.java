package com.stoma.repo;
import com.stoma.entity.QaRecord;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.time.LocalDateTime;
import java.util.List;
public interface QaRecordRepo extends JpaRepository<QaRecord, Long> {
    @Query("select r from QaRecord r where (:from is null or r.createdAt >= :from) and (:to is null or r.createdAt <= :to) order by r.id desc")
    List<QaRecord> search(@Param("from") LocalDateTime from, @Param("to") LocalDateTime to);
}
