package com.banking.notificationservice.service;

import lombok.extern.slf4j.Slf4j;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.messaging.handler.annotation.Payload;
import org.springframework.stereotype.Service;

import java.util.Map;

@Service
@Slf4j
public class NotificationService {
    @KafkaListener(topics = "transaction.otp.generated")
    public void consumeOtpGenerated(
@Payload Map<String, Object> payload) {
        try{
        String accountNumber = (String) payload.get("accountNumber");
        String otp = (String) payload.get("otp");
        String transactionId = (String) payload.get("transactionId");
        String amount = payload.get("amount").toString();
        String reason = (String) payload.get("reason");
        sendAlert(
                accountNumber,
                "TRANSACTION VERIFICATION REQUIRED",
                String.format(
                        "Suspicious activity detected on your account. "+
                                "Reason: %s "+
                                "A transaction of %s is pending verification. "+
                                "Your OTP is: %s. Valid for 5 minutes. "+
                                "If this wasn't you - ignore this message.",
                        reason, amount, otp
                )
        );
    } catch(Exception e){
            log.error("Error at notification service: {}",e.getMessage());
    }
    }

    @KafkaListener(topics = "transaction.completed")
    public void consumeTransactionCompleted(
            @Payload Map<String, Object> payload
    ){
        try{
        String senderAccount = (String) payload.get("senderAccountNumber");
        String receiverAccount = (String) payload.get("receiverAccountNumber");
        String amount = String.valueOf(payload.get("amount"));

        // Debit Alert
        sendAlert(
                senderAccount,
                "DEBIT ALERT",
                String.format("%s debited from account %s",amount,senderAccount)
        );

        // Credit Alert
         sendAlert(
                 receiverAccount,
                 "CREDIT ALERT",
                 String.format("%s credited to account %s",amount,receiverAccount)
         );


        }
        catch(Exception e){
            log.error("Error at notification service - consume transaction completed: {}",e.getMessage());
        }
    }

    @KafkaListener(topics = "fraud.detected")
    public void consumeFraudDetected(
            @Payload Map<String, Object> payload
    ){
        try {
            String accountNumber = (String) payload.get("senderAccountNumber");
            String reason = (String) payload.get("reason");

            sendAlert(
                    accountNumber,
                    "SUSPICIOUS ACTIVITY DETECTED",
                    String.format(
                            "Your account %s has been blocked" +
                                    "Reason %s" +
                                    "Please contact your bank immediately", accountNumber, reason

                    )

            );
        } catch (Exception e){
            log.error("Error at notification service - consume fraud detected: {}",e.getMessage());
        }
    }


    @KafkaListener(topics = "transaction.refunded")
    public void consumeTransactionRefunded(
            @Payload Map<String, Object> payload
    ){
        try {
            String accountNumber = (String) payload.get("senderAccountNumber");
            String amount = String.valueOf(payload.get("amount"));
            String reason = (String) payload.get("reason");
            sendAlert(
                    accountNumber,
                    "REFUND PROCESSED",
                    String.format(
                            "Your transaction of %s was cancelled" +
                                    "%s has been refunded to %s" +
                                    "Reason: %s", amount, amount,accountNumber,reason
                    )
            );
        }
        catch (Exception e){
            log.error("Error at notification service - consume transaction refunded: {}",e.getMessage());
        }
    }


    @KafkaListener(topics = "payment.completed")
    public void consumePaymentCompleted(
            @Payload Map<String, Object> payload
    ){
        try {
            String accountNumber = (String) payload.get("accountNumber");
            String amount = String.valueOf(payload.get("amount"));

            sendAlert(
                    accountNumber,
                    "PAYMENT SUCCESSFUL",
                    String.format(
                            "Payment of %s completed" +
                                    "Razorpay ID: %s",
                            amount,payload.get("razorpayPaymentId")
                    )
            );

        }
        catch (Exception e){
            log.error("Error at notification service - consume payment: {}",e.getMessage());
        }
    }

    @KafkaListener(topics = "payment.failed")
    public void consumePaymentFailed(
            @Payload Map<String, Object> payload
    )
        {
        try {
            String accountNumber = (String) payload.get("accountNumber");
            String amount = String.valueOf(payload.get("amount"));

            sendAlert(
                    accountNumber,
                    "PAYMENT FAILED",
                    String.format("Your payment of %s could not be completed" +
                            "Please try again or contact support" , amount)
            );

        }
        catch (Exception e){
            log.error("Error at notification service - consume payment: {}",e.getMessage());
        }
        }

    private void sendAlert(String accountNumber, String subject, String message) {

        log.info("_________________________________________________");

        log.info("Account: {}",accountNumber);
        log.info("Subject: {}",subject);
        log.info("Message: {}",message);
        log.info("__________________________________________________");
    }
}
