package com.banking.transactionservice.service;

import com.banking.transactionservice.entity.Transaction;
import com.banking.transactionservice.entity.TransactionStatus;
import com.banking.transactionservice.repository.TransactionRepository;
import lombok.AllArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.redis.core.RedisTemplate;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.messaging.handler.annotation.Payload;
import org.springframework.stereotype.Service;

import java.security.SecureRandom;
import java.util.HashMap;
import java.util.Map;
import java.util.concurrent.TimeUnit;

@Service
@Slf4j
@AllArgsConstructor
public class TransactionEventConsumer {

    private final TransactionRepository transactionRepository;
    private final RedisTemplate<String, Object> redisTemplate;
    private final KafkaTemplate<String, Object> kafkaTemplate;
    private final TransactionService transactionService;

    private static final int OTP_EXPIRY_MIN = 5;
    private static final String TRANSACTION_OTP_GENERATED_TOPIC = "transaction.otp.generated";

    /**
     * consume verification.required
     * generate otp and ask user to verify
      * @param payload
     */
    @KafkaListener(topics = "verification.required")
    public void consumeVerificationRequired(
                @Payload Map<String,Object> payload
                ){
        try{
                String transactionId = (String) payload.get("transactionId");
                String accountNumber = (String) payload.get("accountNumber");
                String reason = (String) payload.get("reason");

                log.info("Verification Required - transactionId: {}, accountNumber: {}, reason: {}", transactionId, accountNumber, reason);

            Transaction transaction = transactionRepository.findById(transactionId).orElseThrow(
                    ()-> new RuntimeException("Transaction not found with id: " + transactionId)
            );

            //now adding idempotency check - that too only if payment is processing

            if(transaction.getStatus()!= TransactionStatus.PROCESSING)
            {
                log.warn("Transaction {} not processing - skipping", transactionId);
                return;
            }
            // generate 6 digit otp
                String otp = String.format("%06d", new SecureRandom().nextInt(1_000_000));
            // store otp in redis - expires in 5 min
            String otpKey = "verification:otp:" + transactionId;
            redisTemplate.opsForValue().set(otpKey,otp,OTP_EXPIRY_MIN, TimeUnit.MINUTES);
            // update status
            transaction.setStatus(TransactionStatus.PENDING_VERIFICATION);
            transactionRepository.save(transaction);

            log.info("OTP generated for transaction: {}, expires in {} minutes", transactionId, OTP_EXPIRY_MIN);

            //notify user
            Map<String,Object> otpEvent = new HashMap<>();
            otpEvent.put("transactionId",transactionId);
            otpEvent.put("accountNumber",accountNumber);
            otpEvent.put("reason",reason);
            otpEvent.put("otp",otp);
            otpEvent.put("amount",payload.get("amount"));

            kafkaTemplate.send(TRANSACTION_OTP_GENERATED_TOPIC,transactionId,otpEvent);

        }catch (Exception e){
    log.error("Error at transaction event consumer", e);
        }

        }

        @KafkaListener(topics = "fraud.check.clean")
        public void consumeFraudCheckCleanResult(
            @Payload Map<String,Object> payload
    ) {
        try {
            String transactionId = (String) payload.get("transactionId");
            transactionService.processCleanResult(transactionId);


        } catch (Exception e)
        {
        log.error("Error at transaction event consumer at fraud check result", e);
        }
    }
}
