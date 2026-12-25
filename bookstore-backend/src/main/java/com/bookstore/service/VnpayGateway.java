package com.bookstore.service;

import com.bookstore.entity.OrderPayment;
import com.bookstore.exception.BusinessException;
import com.bookstore.util.PublicRecordCode;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.HttpStatus;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

import java.math.BigDecimal;
import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.HexFormat;
import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.SortedMap;
import java.util.StringJoiner;
import java.util.TreeMap;
import java.util.UUID;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;

@Component
public class VnpayGateway {
    private static final String DEFAULT_PAYMENT_URL = "https://sandbox.vnpayment.vn/paymentv2/vpcpay.html";
    private static final DateTimeFormatter TIME = DateTimeFormatter.ofPattern("yyyyMMddHHmmss")
            .withZone(ZoneId.of("Asia/Ho_Chi_Minh"));
    private static final String[] QUERY_RESPONSE_FIELDS = {
            "vnp_ResponseId", "vnp_Command", "vnp_ResponseCode", "vnp_Message", "vnp_TmnCode", "vnp_TxnRef",
            "vnp_Amount", "vnp_BankCode", "vnp_PayDate", "vnp_TransactionNo", "vnp_TransactionType",
            "vnp_TransactionStatus", "vnp_OrderInfo"
    };

    private final String tmnCode;
    private final String secret;
    private final String paymentUrl;
    private final String returnUrl;
    private final String frontendUrl;
    private final RestClient client;

    VnpayGateway(String tmnCode, String secret, String returnUrl, String frontendUrl, String queryUrl) {
        this(tmnCode, secret, DEFAULT_PAYMENT_URL, returnUrl, frontendUrl, queryUrl);
    }

    @Autowired
    VnpayGateway(@Value("${app.vnpay.tmn-code}") String tmnCode,
                 @Value("${app.vnpay.hash-secret}") String secret,
                 @Value("${app.vnpay.payment-url:" + DEFAULT_PAYMENT_URL + "}") String paymentUrl,
                 @Value("${app.vnpay.return-url}") String returnUrl,
                 @Value("${app.vnpay.frontend-url}") String frontendUrl,
                 @Value("${app.vnpay.query-url}") String queryUrl) {
        this.tmnCode = tmnCode.strip();
        this.secret = secret.strip();
        this.paymentUrl = paymentUrl.strip();
        this.returnUrl = returnUrl;
        this.frontendUrl = frontendUrl.replaceAll("/+$", "");
        HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(4)).build();
        JdkClientHttpRequestFactory factory = new JdkClientHttpRequestFactory(http);
        factory.setReadTimeout(Duration.ofSeconds(6));
        this.client = RestClient.builder().baseUrl(queryUrl).requestFactory(factory).build();
    }

    void requireConfigured() {
        if (tmnCode.isBlank() || secret.isBlank() || returnUrl.isBlank()) {
            throw new BusinessException("Thanh toán VNPay chưa được cấu hình", HttpStatus.SERVICE_UNAVAILABLE);
        }
    }

    String paymentUrl(Long orderId, OrderPayment payment, Instant expiresAt, String ip) {
        requireConfigured();
        SortedMap<String, String> params = new TreeMap<>();
        params.put("vnp_Version", "2.1.0");
        params.put("vnp_Command", "pay");
        params.put("vnp_TmnCode", tmnCode);
        params.put("vnp_Amount", amount(payment.getAmount()));
        params.put("vnp_CurrCode", "VND");
        params.put("vnp_TxnRef", payment.getMerchantRef());
        params.put("vnp_OrderInfo", "Thanh toan don hang " + PublicRecordCode.order(orderId));
        params.put("vnp_OrderType", "other");
        params.put("vnp_Locale", "vn");
        params.put("vnp_ReturnUrl", returnUrl);
        params.put("vnp_IpAddr", ip);
        params.put("vnp_CreateDate", TIME.format(payment.getCreatedAt()));
        params.put("vnp_ExpireDate", TIME.format(expiresAt));

        String query = encoded(params);
        return paymentUrl + "?" + query + "&vnp_SecureHash=" + sign(query);
    }

    boolean validCallback(Map<String, String> params) {
        if (secret.isBlank() || !tmnCode.equals(params.get("vnp_TmnCode"))) {
            return false;
        }
        SortedMap<String, String> signed = new TreeMap<>(params);
        String signature = signed.remove("vnp_SecureHash");
        signed.remove("vnp_SecureHashType");
        signed.keySet().removeIf(key -> !key.startsWith("vnp_"));
        return validSignature(encoded(signed), signature);
    }

    URI resultLocation(Long orderId, String outcome) {
        String path = "/orders";
        if (orderId != null) {
            path += "/" + orderId;
        }
        if (outcome != null && !outcome.isBlank()) {
            path += "?payment=" + encode(outcome);
        }
        return URI.create(frontendUrl + path);
    }

    enum Outcome { PAID, UNPAID, UNKNOWN }
    record Query(String reference, BigDecimal amount, Instant createdAt) {}
    record Result(Outcome outcome, String transactionRef) {}

    Result query(Query query) {
        requireConfigured();
        Map<String, String> request = buildQueryRequest(query);
        Map<String, Object> response = client.post()
                .body(request)
                .retrieve()
                .body(new ParameterizedTypeReference<>() {});

        if (response == null || !tmnCode.equals(value(response, "vnp_TmnCode"))) {
            return new Result(Outcome.UNKNOWN, null);
        }
        if (!query.reference().equals(value(response, "vnp_TxnRef")) || !validQuerySignature(response)) {
            return new Result(Outcome.UNKNOWN, null);
        }
        return readQueryResult(query, response);
    }

    private Map<String, String> buildQueryRequest(Query query) {
        Map<String, String> fields = new LinkedHashMap<>();
        fields.put("vnp_RequestId", UUID.randomUUID().toString().replace("-", ""));
        fields.put("vnp_Version", "2.1.0");
        fields.put("vnp_Command", "querydr");
        fields.put("vnp_TmnCode", tmnCode);
        fields.put("vnp_TxnRef", query.reference());
        fields.put("vnp_TransactionDate", TIME.format(query.createdAt()));
        fields.put("vnp_CreateDate", TIME.format(Instant.now()));
        fields.put("vnp_IpAddr", "127.0.0.1");
        fields.put("vnp_OrderInfo", "Kiem tra giao dich " + query.reference());
        fields.put("vnp_SecureHash", sign(String.join("|", fields.values())));
        return fields;
    }

    private boolean validQuerySignature(Map<String, Object> response) {
        StringJoiner payload = new StringJoiner("|");
        String signature = value(response, "vnp_SecureHash");
        for (String field : QUERY_RESPONSE_FIELDS) {
            payload.add(value(response, field));
        }
        boolean missingPromotion = !response.containsKey("vnp_PromotionCode")
                && !response.containsKey("vnp_PromotionAmount");
        if (missingPromotion && validSignature(payload.toString(), signature)) {
            return true;
        }

        payload.add(value(response, "vnp_PromotionCode"));
        payload.add(value(response, "vnp_PromotionAmount"));
        return validSignature(payload.toString(), signature);
    }

    private Result readQueryResult(Query query, Map<String, Object> response) {
        String code = value(response, "vnp_ResponseCode");
        if ("91".equals(code)) {
            return new Result(Outcome.UNPAID, null);
        }
        if (!"00".equals(code) || !amount(query.amount()).equals(value(response, "vnp_Amount"))) {
            return new Result(Outcome.UNKNOWN, null);
        }

        String status = value(response, "vnp_TransactionStatus");
        String transactionNumber = value(response, "vnp_TransactionNo");
        if ("00".equals(status) && transactionNumber.matches("[0-9]{1,100}")) {
            return new Result(Outcome.PAID, transactionNumber);
        }
        if ("02".equals(status)) {
            return new Result(Outcome.UNPAID, null);
        }
        return new Result(Outcome.UNKNOWN, null);
    }

    static String amount(BigDecimal amount) {
        return amount.movePointRight(2).toBigIntegerExact().toString();
    }

    private static String value(Map<String, Object> map, String field) {
        return Objects.toString(map.get(field), "");
    }

    private boolean validSignature(String payload, String signature) {
        return signature != null && MessageDigest.isEqual(
                sign(payload).getBytes(StandardCharsets.US_ASCII),
                signature.toLowerCase(Locale.ROOT).getBytes(StandardCharsets.US_ASCII));
    }

    private String sign(String payload) {
        try {
            Mac mac = Mac.getInstance("HmacSHA512");
            mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA512"));
            return HexFormat.of().formatHex(mac.doFinal(payload.getBytes(StandardCharsets.UTF_8)));
        } catch (GeneralSecurityException ex) {
            throw new IllegalStateException("Unable to sign VNPay data", ex);
        }
    }

    private static String encoded(SortedMap<String, String> params) {
        StringJoiner query = new StringJoiner("&");
        for (Map.Entry<String, String> entry : params.entrySet()) {
            String value = entry.getValue();
            if (value != null && !value.isEmpty()) {
                query.add(encode(entry.getKey()) + "=" + encode(value));
            }
        }
        return query.toString();
    }

    private static String encode(String value) {
        return URLEncoder.encode(value, StandardCharsets.UTF_8);
    }
}
