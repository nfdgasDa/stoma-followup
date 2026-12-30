package com.stoma.repo;
import com.stoma.entity.Ticket;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
public interface TicketRepo extends JpaRepository<Ticket, Long> {
    List<Ticket> findByPatientIdOrderByCreatedAtDesc(Long patientId);
    List<Ticket> findByStatus(String status);
}
