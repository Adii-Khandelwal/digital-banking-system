package com.banking.transactionservice.service;

import com.banking.transactionservice.client.AccountServiceClient;
import com.banking.transactionservice.dto.TransactionResponse;
import com.banking.transactionservice.dto.TransferRequest;
import com.banking.transactionservice.entity.Transaction;
import com.banking.transactionservice.entity.TransactionStatus;
import com.banking.transactionservice.entity.TransactionType;
import com.banking.transactionservice.event.TransactionCompletedEvent;
import com.banking.transactionservice.event.TransactionInitiatedEvent;
import com.banking.transactionservice.repository.TransactionRepository;
import feign.FeignException;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.redis.core.RedisTemplate;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
@Slf4j
@RequiredArgsConstructor
public class TransactionService {
    private final TransactionRepository transactionRepository;
    private final AccountServiceClient accountServiceClient;
    private final KafkaTemplate<String, Object> kafkaTemplate;
    private final RedisTemplate<String, Object> redisTemplate;



    private static final long STUCK_AFTER_SECONDS = 90;
    private static final long EXPIRED_CODE_AFTER_MINUTES = 6;
    private static final String OTP_KEY = "verification:otp:";
    private static final String TRANSACTION_INITIATED_TOPIC = "transaction.initiated";
    private static final String TRANSACTION_COMPLETED_TOPIC = "transaction.completed";
    private static final String TRANSACTION_REFUNDED_TOPIC = "transaction.refunded";
    private static final String FRAUD_DETECTED_TOPIC = "fraud.detected";

    /*
    SAGA step 1 - Initiate Transfer
    Deducts from sender via feign
    Saves transaction as PROCESSING
    Publish event to Kafka for fraud check
    Returns
    @param request
    @return
     */
    public TransactionResponse transfer(TransferRequest request) {
log.info("SAGA Start - Transfer : {} -> {} amount: {}" ,
        request.getSenderAccountNumber(),
        request.getReceiverAccountNumber(),
        request.getAmount()
         );

    if (request.getSenderAccountNumber().equals(request.getReceiverAccountNumber())) {
        throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Sender and receiver must be different");
    }

    try {
        // receiver must exist, otherwise the later credit fails and the money is lost
        accountServiceClient.getAccount(request.getReceiverAccountNumber());
        accountServiceClient.deductBalance(
                request.getSenderAccountNumber(),
                request.getAmount()
        );
    } catch (FeignException e) {
        throw new ResponseStatusException(HttpStatus.valueOf(e.status() > 0 ? e.status() : 502), "Account service rejected the transfer");
    }

        Transaction transaction = new Transaction();
        transaction.setSenderAccountNumber(request.getSenderAccountNumber());
        transaction.setReceiverAccountNumber(request.getReceiverAccountNumber());
        transaction.setAmount(request.getAmount());
        transaction.setType(TransactionType.TRANSFER);
        transaction.setStatus(TransactionStatus.PROCESSING);
        transaction.setDescription(request.getDescription());
        transaction.setReferenceNumber(UUID.randomUUID().toString());

        Transaction savedTransaction = transactionRepository.save(transaction);
        log.info("Transaction saved as Processing: {}", savedTransaction.getId());

        // SAGA Step - 2 : Publish for fraud check
        TransactionInitiatedEvent event = new TransactionInitiatedEvent(
                savedTransaction.getId(),
                savedTransaction.getSenderAccountNumber(),
                savedTransaction.getReceiverAccountNumber(),
                savedTransaction.getAmount(),
                savedTransaction.getDescription()
        );

        kafkaTemplate.send(TRANSACTION_INITIATED_TOPIC,savedTransaction.getId(),event);
        log.info("SAGA step 2 - TransactionInitiatedEvent published: {}", savedTransaction.getId());

        return mapToResponse(savedTransaction);
}

public TransactionResponse getTransaction(String transactionId) {
        return mapToResponse(transactionRepository.findById(transactionId).orElseThrow(()->
            new ResponseStatusException(HttpStatus.NOT_FOUND, "Transaction not found with id: " + transactionId)

        ));
}

public List<TransactionResponse> getTransactionHistory(String accountNumber) {
        return transactionRepository.findBySenderAccountNumberOrReceiverAccountNumberOrderByCreatedAtDesc(accountNumber, accountNumber)
                .stream()
                .map(this::mapToResponse)
                .collect(Collectors.toList());
}

/*
    Safety net. Every status change goes through transactionRepository.transition (one guarded UPDATE), so only one
    caller can move a transfer out of a state; the loser of a race does nothing.
    - PROCESSING for 90s: the safety check never answered. Cancel and refund.
    - PENDING_VERIFICATION for 6 min: the code expired and nobody entered it. Cancel and refund.
    - FLAGGED without a reason: a refund started but did not finish. Run it again (the credit is idempotent).
     */
    @org.springframework.scheduling.annotation.Scheduled(fixedDelay = 30_000)
    public void rescueTransfers() {
        var now = LocalDateTime.now();
        for (Transaction t : transactionRepository.findByStatusAndCreatedAtBefore(TransactionStatus.PROCESSING, now.minusSeconds(STUCK_AFTER_SECONDS))) {
            if (transactionRepository.transition(t.getId(), TransactionStatus.PROCESSING, TransactionStatus.FLAGGED) == 1) {
                log.warn("Transfer {} stuck in PROCESSING - cancelling and refunding", t.getId());
                refundQuietly(t.getId(), "The safety check did not finish in time. The transfer was cancelled and the money returned.");
            }
        }
        for (Transaction t : transactionRepository.findByStatusAndCreatedAtBefore(TransactionStatus.PENDING_VERIFICATION, now.minusMinutes(EXPIRED_CODE_AFTER_MINUTES))) {
            if (transactionRepository.transition(t.getId(), TransactionStatus.PENDING_VERIFICATION, TransactionStatus.FLAGGED) == 1) {
                log.warn("Transfer {} waited too long for a code - cancelling and refunding", t.getId());
                redisTemplate.delete(OTP_KEY + t.getId());
                refundQuietly(t.getId(), "The code was not entered in time. The transfer was cancelled and the money returned.");
            }
        }
        for (Transaction t : transactionRepository.findByStatusAndFailureReasonIsNullAndCreatedAtBefore(TransactionStatus.FLAGGED, now.minusSeconds(60))) {
            log.warn("Transfer {} was cancelled but its refund did not finish - retrying", t.getId());
            refundQuietly(t.getId(), "The transfer was cancelled and the money returned.");
        }
    }

    private void refundQuietly(String transactionId, String reason) {
        try {
            refund(transactionId, reason);
        } catch (Exception e) {
            // the status is FLAGGED with no reason, so rescueTransfers tries again
            log.error("Refund of transfer {} failed, will retry", transactionId, e);
        }
    }

public java.util.Optional<String> findOtp(String transactionId) {
    return java.util.Optional.ofNullable((String) redisTemplate.opsForValue().get(OTP_KEY + transactionId));
}

public TransactionResponse verifyOTP(String transactionId, String otp) {
        log.info("Verify OTP verification request - transactionId: {}", transactionId);

        Transaction transaction = transactionRepository.findById(transactionId).orElseThrow(
                () -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Transaction not found with id: " + transactionId));

    if (transaction.getStatus() != TransactionStatus.PENDING_VERIFICATION) {
        throw new ResponseStatusException(HttpStatus.CONFLICT, "Transaction is not awaiting verification");
    }

    String otpKey = OTP_KEY + transactionId;
    String storedOtp = (String) redisTemplate.opsForValue().get(otpKey);

    if (storedOtp == null) {
        // the code expired
        log.warn("Otp expired for transactionId: {}", transactionId);
        claim(transactionId, TransactionStatus.FLAGGED);
        refund(transactionId, "The code expired. The transfer was cancelled and the money returned.");
    } else if (!storedOtp.equals(otp)) {
        log.warn("Wrong OTP - blocking account and refunding: transactionId: {}", transactionId);
        claim(transactionId, TransactionStatus.FLAGGED);
        redisTemplate.delete(otpKey);
        blockAccountAndRefund(transaction, "Wrong code entered. The transfer was cancelled, the money returned and the account blocked for security.");
    } else {
        log.info("Otp verified - completing transaction: {}", transactionId);
        claim(transactionId, TransactionStatus.COMPLETED);
        redisTemplate.delete(otpKey);
        completeTransaction(transactionId);
    }
    return mapToResponse(transactionRepository.findById(transactionId).orElseThrow());
}

/** Moves PENDING_VERIFICATION to `to` for exactly one caller; anyone else (a double click, the rescue job) gets 409. */
private void claim(String transactionId, TransactionStatus to) {
    if (transactionRepository.transition(transactionId, TransactionStatus.PENDING_VERIFICATION, to) != 1) {
        throw new ResponseStatusException(HttpStatus.CONFLICT, "Transaction is not awaiting verification");
    }
}

/*
    The caller has already moved the status to FLAGGED. Credit the sender once (idempotent, keyed by the transfer) and
    record why. If the credit fails the reason stays empty and rescueTransfers retries.
     */
private void refund(String transactionId, String reason) {
    Transaction transaction = transactionRepository.findById(transactionId).orElseThrow();
    log.warn("SAGA Compensation - refunding: {}, amount: {}", transaction.getSenderAccountNumber(), transaction.getAmount());

    accountServiceClient.creditOnce(transaction.getSenderAccountNumber(), transaction.getAmount(), "refund:" + transactionId);

    transaction.setFailureReason(reason);
    transactionRepository.save(transaction);

    // publish refund event - Notification service will alert user
    Map<String, Object> refundEvent = new HashMap<>();
    refundEvent.put("transactionId", transaction.getId());
    refundEvent.put("senderAccountNumber", transaction.getSenderAccountNumber());
    refundEvent.put("amount", transaction.getAmount());
    refundEvent.put("reason", reason);
    kafkaTemplate.send(TRANSACTION_REFUNDED_TOPIC, transaction.getId(), refundEvent);

    log.info("SAGA compensation completed : {}, refunded to : {}", transaction.getAmount(), transaction.getSenderAccountNumber());
}

private void blockAccountAndRefund(Transaction transaction, String reason)
{
    // publish fraud.detected - account service will block account
    Map<String, Object> fraudEvent = new HashMap<>();
    fraudEvent.put("transactionId", transaction.getId());
    fraudEvent.put("senderAccountNumber", transaction.getSenderAccountNumber());
    fraudEvent.put("reason", reason);

    kafkaTemplate.send(FRAUD_DETECTED_TOPIC,transaction.getSenderAccountNumber(),fraudEvent);

    log.warn("fraud.detected published - account {} will be blocked, please contact the bank",  transaction.getSenderAccountNumber());

    // SAGA Compensation - refund sender
    refund(transaction.getId(), reason);
}

/** The caller has already moved the status to COMPLETED: stamp the time and tell the other services. */
private void completeTransaction(String transactionId) {
    Transaction transaction = transactionRepository.findById(transactionId).orElseThrow();
    transaction.setCompletedAt(LocalDateTime.now());
    transactionRepository.save(transaction);

    TransactionCompletedEvent completedEvent = new TransactionCompletedEvent();
    completedEvent.setTransactionId(transaction.getId());
    completedEvent.setSenderAccountNumber(transaction.getSenderAccountNumber());
    completedEvent.setReceiverAccountNumber(transaction.getReceiverAccountNumber());
    completedEvent.setAmount(transaction.getAmount());
    completedEvent.setDescription(transaction.getDescription());

    kafkaTemplate.send(TRANSACTION_COMPLETED_TOPIC,transaction.getId(), completedEvent);

    log.info("SAGA Complete - Transaction {} completed", transaction.getId());
}

public void processCleanResult(String transactionId) {
    if (!transactionRepository.existsById(transactionId)) {
        throw new RuntimeException("Transaction not found with id: " + transactionId);
    }
    // only one caller can move PROCESSING onwards; a late result after the rescue job finds it already FLAGGED
    if (transactionRepository.transition(transactionId, TransactionStatus.PROCESSING, TransactionStatus.COMPLETED) != 1) {
        log.warn("Transaction {} not processing - skipping", transactionId);
        return;
    }
    completeTransaction(transactionId);
}

private TransactionResponse mapToResponse(Transaction savedTransaction) {
    TransactionResponse transactionResponse = new TransactionResponse();
        transactionResponse.setId(savedTransaction.getId());
        transactionResponse.setSenderAccountNumber(savedTransaction.getSenderAccountNumber());
        transactionResponse.setReceiverAccountNumber(savedTransaction.getReceiverAccountNumber());
        transactionResponse.setAmount(savedTransaction.getAmount());
        transactionResponse.setType(savedTransaction.getType());
        transactionResponse.setStatus(savedTransaction.getStatus());
        transactionResponse.setReferenceNumber(savedTransaction.getReferenceNumber());
        transactionResponse.setDescription(savedTransaction.getDescription());
        transactionResponse.setFailureReason(savedTransaction.getFailureReason());
        transactionResponse.setCreatedAt(savedTransaction.getCreatedAt());
        transactionResponse.setCompletedAt(savedTransaction.getCompletedAt());

        return transactionResponse;
}
}
