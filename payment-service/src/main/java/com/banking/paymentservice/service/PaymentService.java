package com.banking.paymentservice.service;

import com.banking.paymentservice.PaymentStatus;
import com.banking.paymentservice.dto.CreatePaymentRequest;
import com.banking.paymentservice.dto.PaymentOrderResponse;
import com.banking.paymentservice.entity.Payment;
import com.banking.paymentservice.repository.PaymentRepository;
import com.razorpay.Order;
import com.razorpay.RazorpayClient;
import com.razorpay.RazorpayException;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.json.JSONObject;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.util.HashMap;
import java.util.Map;
import java.util.UUID;

@Service
@Slf4j
@RequiredArgsConstructor
public class PaymentService {
    private final PaymentRepository paymentRepository;

    private static final String PAYMENT_COMPLETED_TOPIC = "payment.completed";
    private static final String PAYMENT_FAILED_TOPIC = "payment.failed";

    private final KafkaTemplate<String,Object> kafkaTemplate;

    @Value("${razorpay.key-id}")
    private String keyId;
    @Value("${razorpay.key-secret}")
    private String keySecret;

    /**
     * Create Razorpay Orderr
     * FLOW:
     * 1. create order in Razorpoy
     * 2. Save Payment record in DB
     * 3. Return order details to frontend
     * 4. Frontend shows Razorpay checkout page
     * 5. User pays
     * 6. Razorpay calls webhook
     *
     * @param request
     * @return
     */
    public PaymentOrderResponse createPaymentOrder (CreatePaymentRequest request) throws RazorpayException {

        log.info("creating payment order for account: {} and amount: {}",
                request.getAccountNumber(), request.getAmount());


        RazorpayClient razorpayClient = new RazorpayClient(keyId, keySecret); // need to pass keyId and keySecret

        // converted amount

        int convertedAmount = request.getAmount().multiply(BigDecimal.valueOf(100)).intValue();

        JSONObject orderRequest = new JSONObject();
        orderRequest.put("amount",convertedAmount);
        orderRequest.put("currency","INR");
        orderRequest.put("receipt", "rcpt_" + System.currentTimeMillis()
                + UUID.randomUUID().toString().replace("-","").substring(0,10));

        Order razorpayOrder = razorpayClient.orders.create(orderRequest);

        log.info("payment order created: {}", razorpayOrder.get("id").toString());

        // save payment record
        Payment payment  = new Payment();
        payment.setRazorpayOrderId(razorpayOrder.get("id").toString());
        payment.setAccountNumber(request.getAccountNumber());
        payment.setAmount(request.getAmount());
        payment.setCurrency("INR");
        payment.setStatus(PaymentStatus.CREATED);
        payment.setDescription(request.getDescription());

        Payment savedPayment = paymentRepository.save(payment);

    return new PaymentOrderResponse(
            savedPayment.getId(),
            razorpayOrder.get("id").toString(),
            request.getAmount(),
            "INR",
            "CREATED",
            keyId
    );
    }

    public void handleWebhook(Map<String,Object>payload)
    {
        log.info("Razorpay webhook received: {}", payload.get("event"));

        String event = (String) payload.get("event");

        if("payment.captured".equals(event))
        {
            handlePaymentSuccess(payload);
        }else if("payment.failed".equals(event))
        {
            handlePaymentFailure(payload);
        }
    }

    private void handlePaymentSuccess(Map<String, Object> payload) {
        try {
            Map<String,Object> paymentData = extractPaymentData(payload);
            String orderId = (String) paymentData.get("order_id");
            String paymentId = (String) paymentData.get("id");

            Payment payment = paymentRepository.findByRazorpayOrderId(orderId).orElseThrow(
                    () -> new RuntimeException("Payment not found for orderId: " + orderId)
            );

            payment.setRazorpayPaymentId(paymentId);
            payment.setStatus(PaymentStatus.COMPLETED);

            paymentRepository.save(payment);

            // Publish payment completed event
            Map<String,Object> eventData = new HashMap<>();
            eventData.put("paymentId",payment.getId());
            eventData.put("accountNumber",payment.getAccountNumber());
            eventData.put("amount",payment.getAmount());
            eventData.put("razorpayPaymentId",paymentId);

            kafkaTemplate.send(PAYMENT_COMPLETED_TOPIC, payment.getId(),eventData);
            log.info("Payment completed: {}", payment.getId());



        } catch (Exception e) {
            log.error("Error handling payment success : {}", e.getMessage());
        }
    }

    private void handlePaymentFailure(Map<String, Object> payload) {
        try {
            Map<String, Object> paymentData = extractPaymentData(payload);
            String orderId = (String) paymentData.get("order_id");

            Payment payment = paymentRepository.findByRazorpayOrderId(orderId).orElseThrow(
                    () -> new RuntimeException("Payment not found for orderId: " + orderId)
            );
            payment.setStatus(PaymentStatus.FAILED);
            payment.setFailureReason("Payment failed via Razorpay API");
            paymentRepository.save(payment);

            // Publish payment failed event
            Map<String, Object> eventData = new HashMap<>();
            eventData.put("paymentId", payment.getId());
            eventData.put("accountNumber", payment.getAccountNumber());
            eventData.put("amount", payment.getAmount());
            eventData.put("reason", "Payment failed via Razorpay API");

            kafkaTemplate.send(PAYMENT_FAILED_TOPIC, payment.getId(), eventData);

            log.warn("Payment failed: {}", payment.getId());
        } catch (Exception e) {
            log.error("Error handling payment failure : {}", e.getMessage());
        }
    }

    private Map<String,Object> extractPaymentData(Map<String, Object> payload) {
        Map<String,Object> entity =  (Map<String,Object>) payload.get("payload");
        Map<String,Object> paymentWrapper = ( Map<String,Object>) entity.get("payment");

        return (Map<String,Object>) paymentWrapper.get("entity");

    }









}
