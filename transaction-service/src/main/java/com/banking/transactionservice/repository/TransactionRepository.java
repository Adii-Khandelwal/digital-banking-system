package com.banking.transactionservice.repository;

import com.banking.transactionservice.entity.Transaction;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface TransactionRepository extends JpaRepository<Transaction,String> {
    List<Transaction> findBySenderAccountNumberOrderByCreatedAtDesc(String senderAccountNumber);

    // history shows money sent and money received
    List<Transaction> findByStatusAndCreatedAtBefore(com.banking.transactionservice.entity.TransactionStatus status, java.time.LocalDateTime before);

    List<Transaction> findBySenderAccountNumberOrReceiverAccountNumberOrderByCreatedAtDesc(String sender, String receiver);
}
