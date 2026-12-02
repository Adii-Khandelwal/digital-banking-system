package com.banking.paymentservice.service;

import com.banking.paymentservice.PaymentStatus;
import com.banking.paymentservice.dto.CreatePaymentRequest;
import com.banking.paymentservice.dto.PaymentOrderResponse;
import com.banking.paymentservice.entity.Payment;
import com.banking.paymentservice.repository.PaymentRepository;
import com.razorpay.Order;
import com.razorpay.RazorpayClient;
import com.razorpay.RazorpayException;
import com.razorpay.Utils;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.json.JSONObject;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.stereotype.Service;

import org.springframework.http.HttpStatus;
import org.springframework.web.client.HttpStatusCodeException;
import org.springframework.web.client.RestClient;
import org.springframework.web.server.ResponseStatusException;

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
    @Value("${razorpay.webhook-secret}")
    private String webhookSecret;
    @Value("${account.service.url}")
    private String accountServiceUrl;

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


        verifyAccountExists(request.getAccountNumber());

        RazorpayClient razorpayClient = new RazorpayClient(keyId, keySecret); // need to pass keyId and keySecret

        // converted amount

        long convertedAmount = toPaise(request.getAmount());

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

    public java.util.List<Payment> getPaymentsByAccount(String accountNumber) {
        return paymentRepository.findByAccountNumberOrderByCreatedAtDesc(accountNumber);
    }

    private static long toPaise(BigDecimal amount) {
        // UNNECESSARY throws if amount has more than 2 decimals instead of silently rounding
        try {
            return amount.multiply(BigDecimal.valueOf(100)).setScale(0, java.math.RoundingMode.UNNECESSARY).longValueExact();
        } catch (ArithmeticException e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Amount can have at most two decimals");
        }
    }

    private void verifyAccountExists(String accountNumber) {
        try {
            RestClient.create(accountServiceUrl).get()
                    .uri("/api/v1/accounts/{n}", accountNumber)
                    .retrieve().toBodilessEntity();
        } catch (HttpStatusCodeException e) {
            // account-service answers any lookup failure with a non-2xx
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Account not found: " + accountNumber);
        }
    }

    public void handleWebhook(String body, String signature) {
        try {
            if (!Utils.verifyWebhookSignature(body, signature, webhookSecret)) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid webhook signature");
            }
        } catch (RazorpayException e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid webhook signature");
        }

        Map<String, Object> payload = new JSONObject(body).toMap();
        String event = (String) payload.get("event");
        log.info("Razorpay webhook received: {}", event);

        if ("payment.captured".equals(event)) {
            handlePaymentSuccess(payload);
        } else if ("payment.failed".equals(event)) {
            handlePaymentFailure(payload);
        }
    }

    private void handlePaymentSuccess(Map<String, Object> payload) {
        Map<String, Object> paymentData = extractPaymentData(payload);
        String orderId = (String) paymentData.get("order_id");
        String paymentId = (String) paymentData.get("id");

        Payment payment = paymentRepository.findByRazorpayOrderId(orderId).orElse(null);
        if (payment == null) {
            log.warn("No payment for Razorpay order {} - ignoring", orderId);
            return;
        }
        // Razorpay retries webhooks; a FAILED order can still succeed on a later attempt
        if (payment.getStatus() == PaymentStatus.COMPLETED) {
            log.info("Payment {} already completed - skipping", payment.getId());
            return;
        }
        long paid = ((Number) paymentData.get("amount")).longValue();
        if (paid != toPaise(payment.getAmount())) {
            log.error("Amount mismatch for payment {}: paid {} paise, expected {}", payment.getId(), paid, payment.getAmount());
            return;
        }

        payment.setRazorpayPaymentId(paymentId);
        payment.setStatus(PaymentStatus.COMPLETED);
        paymentRepository.save(payment);

        Map<String, Object> eventData = new HashMap<>();
        eventData.put("paymentId", payment.getId());
        eventData.put("accountNumber", payment.getAccountNumber());
        eventData.put("amount", payment.getAmount());
        eventData.put("razorpayPaymentId", paymentId);

        kafkaTemplate.send(PAYMENT_COMPLETED_TOPIC, payment.getId(), eventData);
        log.info("Payment completed: {}", payment.getId());
    }

    private void handlePaymentFailure(Map<String, Object> payload) {
        Map<String, Object> paymentData = extractPaymentData(payload);
        String orderId = (String) paymentData.get("order_id");

        Payment payment = paymentRepository.findByRazorpayOrderId(orderId).orElse(null);
        if (payment == null || payment.getStatus() != PaymentStatus.CREATED) {
            log.info("Ignoring payment.failed for order {}", orderId);
            return;
        }
        payment.setStatus(PaymentStatus.FAILED);
        payment.setFailureReason("Payment failed via Razorpay API");
        paymentRepository.save(payment);

        Map<String, Object> eventData = new HashMap<>();
        eventData.put("paymentId", payment.getId());
        eventData.put("accountNumber", payment.getAccountNumber());
        eventData.put("amount", payment.getAmount());
        eventData.put("reason", "Payment failed via Razorpay API");

        kafkaTemplate.send(PAYMENT_FAILED_TOPIC, payment.getId(), eventData);
        log.warn("Payment failed: {}", payment.getId());
    }

    @SuppressWarnings("unchecked")
    private Map<String, Object> extractPaymentData(Map<String, Object> payload) {
        Map<String, Object> inner = (Map<String, Object>) payload.get("payload");
        Map<String, Object> paymentWrapper = (Map<String, Object>) inner.get("payment");
        return (Map<String, Object>) paymentWrapper.get("entity");
    }
}
