package com.stoma.entity;

import jakarta.persistence.*;
import lombok.Data;
import java.time.LocalDateTime;

@Data
@Entity
@Table(name = "consult_ticket")
public class Ticket {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private String ticketNo;
    private Long patientId;
    private Long doctorId;
    private String type;
    @Column(columnDefinition = "TEXT") private String description;
    private String status; // PENDING / REPLIED / TIMEOUT
    private Boolean emergency;
    @Column(columnDefinition = "TEXT") private String reply;
    private Long repliedBy;
    private LocalDateTime repliedAt;
    private LocalDateTime dueAt;
    private Boolean supervisorNotified;
    private LocalDateTime createdAt;
}
