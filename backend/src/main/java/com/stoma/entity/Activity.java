package com.stoma.entity;

import jakarta.persistence.*;
import lombok.Data;
import java.time.LocalDateTime;

@Data
@Entity
@Table(name = "act_activity")
public class Activity {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private String title;
    private LocalDateTime startTime;
    private String location;
    private Integer quota;
    @Column(columnDefinition = "TEXT") private String description;
    private String status; // OPEN / CLOSED / FINISHED
    private Boolean listed;
    private Long createdBy;
    private LocalDateTime createdAt;
}
