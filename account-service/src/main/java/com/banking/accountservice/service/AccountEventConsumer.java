package com.banking.accountservice.service;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.messaging.handler.annotation.Payload;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.util.Map;

// Listeners let exceptions propagate so Kafka retries and then logs the failed record,
// instead of swallowing it and silently losing a credit.
@Service
@Slf4j
@RequiredArgsConstructor
public class AccountEventConsumer {

    private final AccountService accountService;

    /*
    Consume transaction.completed event from kafka
    credits receiver account
     */
    @KafkaListener(topics = "transaction.completed")
    public void consumeTransactionCompleted(@Payload Map<String, Object> payload) {
        String transactionId = (String) payload.get("transactionId");
        String receiverAccount = (String) payload.get("receiverAccountNumber");
        BigDecimal amount = new BigDecimal(payload.get("amount").toString());

        log.info("Crediting account: {} amount: {} for transaction {}", receiverAccount, amount, transactionId);
        accountService.creditBalanceOnce("txn:" + transactionId, receiverAccount, amount);
    }

    /*
    Consume payment.completed (Razorpay payment captured) and credit the account.
     */
    @KafkaListener(topics = "payment.completed")
    public void consumePaymentCompleted(@Payload Map<String, Object> payload) {
        String paymentId = (String) payload.get("paymentId");
        String accountNumber = (String) payload.get("accountNumber");
        BigDecimal amount = new BigDecimal(payload.get("amount").toString());

        log.info("Payment credit: account {} amount {} payment {}", accountNumber, amount, paymentId);
        accountService.creditBalanceOnce("pay:" + paymentId, accountNumber, amount);
    }

    /*
    consume fraud.detected event from kafka
    blocks the flagged account.
     */
    @KafkaListener(topics = "fraud.detected")
    public void consumeFraudDetected(@Payload Map<String, Object> payload) {
        String accountNumber = (String) payload.get("senderAccountNumber");
        log.info("Fraud detected - blocking account: {}", accountNumber);
        accountService.blockAccount(accountNumber);
    }
}
