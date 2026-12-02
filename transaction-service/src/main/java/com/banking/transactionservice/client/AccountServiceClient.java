package com.banking.transactionservice.client;

import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestParam;

import java.math.BigDecimal;
import java.util.Map;

@FeignClient(name = "account-service", url = "${account.service.url}")
public interface AccountServiceClient {
    @GetMapping("/api/v1/accounts/{accountNumber}")
    Map<String, Object> getAccount(@PathVariable String accountNumber);

    @PutMapping("/api/v1/accounts/{accountNumber}/deduct")
    String deductBalance(
            @PathVariable String accountNumber,
            @RequestParam BigDecimal amount
    );

    // Credits once per eventId, so a retried refund cannot pay twice.
    @PutMapping("/api/v1/accounts/{accountNumber}/credit-once")
    String creditOnce(
            @PathVariable String accountNumber,
            @RequestParam BigDecimal amount,
            @RequestParam String eventId
    );

    @PutMapping("/api/v1/accounts/{accountNumber}/credit")
    String creditBalance(
            @PathVariable String accountNumber,
            @RequestParam BigDecimal amount
    );

}

