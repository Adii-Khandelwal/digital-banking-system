package com.banking.accountservice.service;

import com.banking.accountservice.DTO.AccountResponse;
import com.banking.accountservice.DTO.CreateAccountRequest;
import com.banking.accountservice.entity.Account;
import com.banking.accountservice.entity.AccountStatus;
import com.banking.accountservice.entity.AccountType;
import com.banking.accountservice.entity.ProcessedEvent;
import com.banking.accountservice.repository.AccountRepository;
import com.banking.accountservice.repository.ProcessedEventRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.security.SecureRandom;

@Service
@Slf4j
@RequiredArgsConstructor


public class AccountService {
    private final AccountRepository accountRepository;
    private final ProcessedEventRepository processedEventRepository;
    private static SecureRandom secureRandom = new SecureRandom();

    public AccountResponse createAccount(CreateAccountRequest request) {
        log.info("Creating account for :{}", request.getEmail());

        if(accountRepository.existsByEmail(request.getEmail())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "account already exists for email:" + request.getEmail());
        }

        Account account = new Account();
        account.setAccountHolderName(request.getAccountHolderName());
        account.setEmail(request.getEmail());
        account.setPhone(request.getPhone());
        account.setAccountType(request.getAccountType());
        account.setStatus(AccountStatus.ACTIVE);
        account.setBalance(request.getInitialDeposit());
        account.setAccountNumber(generateAccountNumber());
        account.setDailyInterestLimit(
                request.getAccountType() == AccountType.SAVINGS
                ? new BigDecimal("100000")
                        : new BigDecimal("500000")
        );

        Account savedAccount = accountRepository.save(account);
        log.info("Saved account for :{}", savedAccount.getAccountNumber());

        return mapToResponse(savedAccount);
    }
    /*
        get account by account number
        @param accountNumber
        @return
         */
    public AccountResponse getAccount(String accountNumber) {
        Account account = accountRepository.findByAccountNumber(accountNumber)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "account not found for accountNumber:" + accountNumber));
        return mapToResponse(account);
    }
    /*
     get account balance
    @param accountNumber
    @return
     */

    public BigDecimal getBalance(String accountNumber) {
        Account account = accountRepository.findByAccountNumber(accountNumber)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "account not found for accountNumber:" + accountNumber));
        return account.getBalance();
    }
    /*
    Block account - called by fraud detection service via kafka
    @param accountNumber
     */
    public void blockAccount(String accountNumber) {
    log.info("Blocking account for :{}", accountNumber);
    Account account = accountRepository.findByAccountNumber(accountNumber)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "account not found for accountNumber:" + accountNumber));
    account.setStatus(AccountStatus.BLOCKED);
    accountRepository.save(account);
    log.info("Account blocked for :{}", accountNumber);
    }
    /*
        deduct balance from sender account
        called by transaction service
        @param accountNumber
        @param amount
         */
    public void deductBalance(String accountNumber,BigDecimal balance) {
        Account account = accountRepository.findByAccountNumber(accountNumber)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "account not found for accountNumber:" + accountNumber));
        if(account.getStatus() != AccountStatus.ACTIVE) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "account status not active for accountNumber:" + accountNumber);
        }

        if(account.getBalance().compareTo(balance) <= 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Insufficient funds for account:" + accountNumber);
        }

        account.setBalance(account.getBalance().subtract(balance));
        accountRepository.save(account);
        log.info("Balance updated. New Balance :{}", account.getBalance());

    }
    /*
    Credit balance
    called by Transaction Service via Kafka
    @param accountNumber
    @param amount
     */
    public void creditBalance(String accountNumber,BigDecimal amount) {
        log.info("Credit {} to account: {}",amount, accountNumber);

        Account account = accountRepository.findByAccountNumber(accountNumber)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "account not found for accountNumber:" + accountNumber));

        account.setBalance(account.getBalance().add(amount));
        accountRepository.save(account);

        log.info("Balance credited. New Balance :{}", account.getBalance());

    }

    /*
    Credit once per event id (transactionId / paymentId); a Kafka redelivery is skipped.
     */
    @Transactional
    public void creditBalanceOnce(String eventId, String accountNumber, BigDecimal amount) {
        if (processedEventRepository.existsById(eventId)) {
            log.warn("Event {} already applied - skipping credit", eventId);
            return;
        }
        creditBalance(accountNumber, amount);
        processedEventRepository.save(new ProcessedEvent(eventId));
    }

    //generate 12-digit account number
    private String generateAccountNumber(){
    String accountNumber;
    do{
        long number = secureRandom.nextLong(1_000_000_000_000L);
        accountNumber = String.format("%012d", number);
    }while(accountRepository.existsByAccountNumber(accountNumber));
        return  accountNumber;
    }



    private AccountResponse mapToResponse(Account account) {
        AccountResponse response = new AccountResponse();
        response.setId(account.getId());
        response.setAccountNumber(account.getAccountNumber());
        response.setAccountHolderName(account.getAccountHolderName());
        response.setEmail(account.getEmail());
        response.setPhone(account.getPhone());
        response.setAccountType(account.getAccountType());
        response.setStatus(account.getStatus());
        response.setBalance(account.getBalance());
        response.setDailyInterestLimit(account.getDailyInterestLimit());
        return response;
    }

}
