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
    Safety net: if the fraud check never answers (service down, error), a PROCESSING transfer would hold the sender's
    money forever. After STUCK_AFTER_SECONDS it is refunded. A late result is ignored because processCleanResult and
    the verification consumer only act on PROCESSING.
     */
    @org.springframework.scheduling.annotation.Scheduled(fixedDelay = 30_000)
    public void refundStuckTransfers() {
        var cutoff = LocalDateTime.now().minusSeconds(STUCK_AFTER_SECONDS);
        for (Transaction t : transactionRepository.findByStatusAndCreatedAtBefore(TransactionStatus.PROCESSING, cutoff)) {
            try {
                log.warn("Transfer {} stuck in PROCESSING - refunding the sender", t.getId());
                compensateTransaction(t, "The safety check did not finish in time. ");
            } catch (Exception e) {
                log.error("Could not refund stuck transfer {}", t.getId(), e);
            }
        }
    }

public java.util.Optional<String> findOtp(String transactionId) {
    return java.util.Optional.ofNullable((String) redisTemplate.opsForValue().get("verification:otp:" + transactionId));
}

public TransactionResponse verifyOTP(String transactionId, String otp) {
        log.info("Verify OTP verification request - transactionId: {}", transactionId);

        Transaction transaction = transactionRepository.findById(transactionId).orElseThrow(
                () -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Transaction not found with id: " + transactionId));

    if (transaction.getStatus() != TransactionStatus.PENDING_VERIFICATION) {
        throw new ResponseStatusException(HttpStatus.CONFLICT, "Transaction is not awaiting verification");
    }

    String otpKey = "verification:otp:" + transactionId;
    String storedOtp = (String) redisTemplate.opsForValue().get(otpKey);

    if(storedOtp == null) {
        // otp is expired
        log.warn("Otp expired for transactionId: {}", transactionId);
        compensateTransaction(transaction, "OTP expired - transaction cancelled and amount refunded");
        return mapToResponse(transaction);
    }

    if(!storedOtp.equals(otp)){
        log.warn("Wrong OTP - blocking account and refunding: transactionId: {}", transactionId);
        redisTemplate.delete(otpKey);
        blockAccountAndCompensate(transaction,"Wrong OTP entered - transaction cancelled" + " account blocked for security");
        return mapToResponse(transaction);
    }

    // otp correct
    log.info("Otp verified - completing transaction: {}", transactionId);
    redisTemplate.delete(otpKey);
    completeTransaction(transaction);
    return mapToResponse(transaction);

}

private void compensateTransaction(Transaction transaction, String reason) {
        log.warn("SAGA Compensation - refunding: {}, amount: {}",transaction.getSenderAccountNumber(),
                transaction.getAmount());

        // credit money back to sender synchronously
    accountServiceClient.creditBalance(
            transaction.getSenderAccountNumber(),
            transaction.getAmount());

    transaction.setStatus(TransactionStatus.FLAGGED);
    transaction.setFailureReason(reason + "SAGA compensation executed - amount credited back at " + LocalDateTime.now());

    transactionRepository.save(transaction);

    // publish refund event - Notification service will alert user
    Map<String, Object> refundEvent = new HashMap<>();
    refundEvent.put("transactionId", transaction.getId());
    refundEvent.put("senderAccountNumber", transaction.getSenderAccountNumber());
    refundEvent.put("amount", transaction.getAmount());
    refundEvent.put("reason", reason);
    kafkaTemplate.send(TRANSACTION_REFUNDED_TOPIC,transaction.getId(), refundEvent);

    log.info("SAGA compensation completed : {}, refunded to : {}", transaction.getAmount(),transaction.getSenderAccountNumber());
}

private void blockAccountAndCompensate(Transaction transaction, String reason)
{
    // publish fraud.detected - account service will block account
    Map<String, Object> fraudEvent = new HashMap<>();
    fraudEvent.put("transactionId", transaction.getId());
    fraudEvent.put("senderAccountNumber", transaction.getSenderAccountNumber());
    fraudEvent.put("reason", reason);

    kafkaTemplate.send(FRAUD_DETECTED_TOPIC,transaction.getSenderAccountNumber(),fraudEvent);

    log.warn("fraud.detected published - account {} will be blocked, please contact the bank",  transaction.getSenderAccountNumber());

    // SAGA Compensation - refund sender
    compensateTransaction(transaction,reason);
}

private void completeTransaction(Transaction transaction) {
        transaction.setStatus(TransactionStatus.COMPLETED);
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

    Transaction transaction = transactionRepository.findById(transactionId).orElseThrow(
            () -> new RuntimeException("Transaction not found with id: " + transactionId));

    //add idempotency
    if(transaction.getStatus()!= TransactionStatus.PROCESSING)
    {
        log.warn("Transaction {} not processing - skipping", transactionId);
        return;
    }

    completeTransaction(transaction);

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
