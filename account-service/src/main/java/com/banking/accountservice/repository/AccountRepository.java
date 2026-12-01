package com.banking.accountservice.repository;

import com.banking.accountservice.entity.Account;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;

import java.util.Optional;

public interface AccountRepository extends JpaRepository<Account, String> {

    boolean existsByEmail(String email);
    boolean existsByAccountNumber(String accountNumber);

    Optional<Account> findByAccountNumber(String accountNumber);

    /*
    Balance and status change in single UPDATE statements. Read-modify-save would let two requests that touch the same
    account at once (a refund and a block, two deductions) overwrite each other.
     */
    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Transactional
    @Query("update Account a set a.balance = a.balance + :amount where a.accountNumber = :accountNumber")
    int credit(@Param("accountNumber") String accountNumber, @Param("amount") BigDecimal amount);

    // Only an active account with strictly more than the amount; returns 0 otherwise.
    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Transactional
    @Query("update Account a set a.balance = a.balance - :amount where a.accountNumber = :accountNumber and a.status = com.banking.accountservice.entity.AccountStatus.ACTIVE and a.balance > :amount")
    int deduct(@Param("accountNumber") String accountNumber, @Param("amount") BigDecimal amount);

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Transactional
    @Query("update Account a set a.status = com.banking.accountservice.entity.AccountStatus.BLOCKED where a.accountNumber = :accountNumber")
    int block(@Param("accountNumber") String accountNumber);

}
