package com.banking.transactionservice.repository;

import com.banking.transactionservice.entity.Transaction;
import com.banking.transactionservice.entity.TransactionStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

public interface TransactionRepository extends JpaRepository<Transaction,String> {
    List<Transaction> findBySenderAccountNumberOrderByCreatedAtDesc(String senderAccountNumber);

    // history shows money sent and money received
    List<Transaction> findByStatusAndCreatedAtBefore(TransactionStatus status, java.time.LocalDateTime before);

    // FLAGGED rows whose refund never finished (the reason is written only after the refund succeeds)
    List<Transaction> findByStatusAndFailureReasonIsNullAndCreatedAtBefore(TransactionStatus status, java.time.LocalDateTime before);

    /*
    The only way a status changes. One guarded UPDATE: it succeeds (returns 1) for exactly one caller, so a late fraud
    result, the rescue job and a double-clicked OTP can never both act on the same transfer.
     */
    // clearAutomatically: drop the cached copies so the next read sees the new status; otherwise a later save() writes the old one back
    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Transactional
    @Query("update Transaction t set t.status = :to where t.id = :id and t.status = :from")
    int transition(@Param("id") String id, @Param("from") TransactionStatus from, @Param("to") TransactionStatus to);

    List<Transaction> findBySenderAccountNumberOrReceiverAccountNumberOrderByCreatedAtDesc(String sender, String receiver);
}
