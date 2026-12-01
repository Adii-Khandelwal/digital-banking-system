package com.banking.accountservice.entity;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import lombok.Data;
import lombok.NoArgsConstructor;

// Marks a Kafka event as applied so a redelivery cannot credit twice
@Entity
@Data
@NoArgsConstructor
public class ProcessedEvent {
    @Id
    private String eventId;

    public ProcessedEvent(String eventId) {
        this.eventId = eventId;
    }
}
