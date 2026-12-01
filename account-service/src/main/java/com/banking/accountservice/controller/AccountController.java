package com.banking.accountservice.controller;

import com.banking.accountservice.DTO.AccountResponse;
import com.banking.accountservice.DTO.CreateAccountRequest;
import com.banking.accountservice.service.AccountService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;

@RestController
@RequestMapping("/api/v1/accounts")
@Slf4j
@RequiredArgsConstructor
public class AccountController {
    private final AccountService accountService;

    @PostMapping
    public ResponseEntity<AccountResponse> createAccount(
            @Valid @RequestBody CreateAccountRequest request
            ){
        return ResponseEntity.status(HttpStatus.CREATED).body(
                accountService.createAccount(request)
        );
    }

    @GetMapping("/{accountNumber}")
    public ResponseEntity<AccountResponse> getAccount(
            @PathVariable String accountNumber
    ){
        return ResponseEntity.status(HttpStatus.OK).body(accountService.getAccount(accountNumber));
    }

    @GetMapping("/{accountNumber}/balance")
    public ResponseEntity<BigDecimal> getBalance(
            @PathVariable String accountNumber
    ){
      return ResponseEntity.status(HttpStatus.OK).body(accountService.getBalance(accountNumber));
    }

    @PutMapping("/{accountNumber}/block")
    public ResponseEntity<String> blockAccount(
            @PathVariable String accountNumber
    ){
        accountService.blockAccount(accountNumber);
        return ResponseEntity.status(HttpStatus.OK).body("Account is blocked successfully");
    }

    /*
    SAGA step 1 - deduct balance
    called by Transaction service when transfer is initiated
     */

    @PutMapping("/{accountNumber}/deduct")
    public ResponseEntity<String> deductBalance(
            @PathVariable String accountNumber,
            @RequestParam BigDecimal amount
    ){
        accountService.deductBalance(accountNumber,amount);
        return ResponseEntity.status(HttpStatus.OK).body("Balance deducted successfully");
    }

    /*
    SAFA step 4 - Compensating transaction endpoint
    Called by Transaction service in 2 scenarios:
    1. Fraud detected -> refund sender (undo step 1)
    2. Transaction completed -> credit receiver
     */

    // Credits once per eventId: used for refunds, so a retry cannot pay twice.
    @PutMapping("/{accountNumber}/credit-once")
    public ResponseEntity<String> creditBalanceOnce(
            @PathVariable String accountNumber,
            @RequestParam BigDecimal amount,
            @RequestParam String eventId
    ){
        accountService.creditBalanceOnce(eventId, accountNumber, amount);
        return ResponseEntity.status(HttpStatus.OK).body("Balance credited successfully");
    }

    @PutMapping("/{accountNumber}/credit")
    public ResponseEntity<String> creditBalance(
            @PathVariable String accountNumber,
            @RequestParam BigDecimal amount
    ){
        accountService.creditBalance(accountNumber,amount);
        return ResponseEntity.status(HttpStatus.OK).body("Balance credited successfully");
    }


}
