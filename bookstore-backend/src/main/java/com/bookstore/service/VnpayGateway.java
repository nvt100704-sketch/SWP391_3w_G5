package com.bookstore.service;
import com.bookstore.entity.OrderPayment;

import com.bookstore.util.PublicRecordCode;

import com.bookstore.exception.BusinessException;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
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
import java.util.Map;
import java.util.TreeMap;
import java.util.UUID;
import java.util.stream.Collectors;

@Component
public class VnpayGateway {
    private static final String DEFAULT_PAYMENT_URL = "https://sandbox.vnpayment.vn/paymentv2/vpcpay.html";
    private static final DateTimeFormatter TIME = DateTimeFormatter.ofPattern("yyyyMMddHHmmss")
            .withZone(ZoneId.of("Asia/Ho_Chi_Minh"));
    private static final String[] QUERY_RESPONSE_FIELDS = {
            "vnp_ResponseId", "vnp_Command", "vnp_ResponseCode", "vnp_Message", "vnp_TmnCode", "vnp_TxnRef",
            "vnp_Amount", "vnp_BankCode", "vnp_PayDate", "vnp_TransactionNo", "vnp_TransactionType",
            "vnp_TransactionStatus", "vnp_OrderInfo", "vnp_PromotionCode", "vnp_PromotionAmount"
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
        var http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(4)).build();
        var factory = new JdkClientHttpRequestFactory(http);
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
        Map<String, String> params = Map.ofEntries(
                Map.entry("vnp_Version", "2.1.0"), Map.entry("vnp_Command", "pay"),
                Map.entry("vnp_TmnCode", tmnCode), Map.entry("vnp_Amount", amount(payment.amount)),
                Map.entry("vnp_CurrCode", "VND"), Map.entry("vnp_TxnRef", payment.merchantRef),
                Map.entry("vnp_OrderInfo", "Thanh toan don hang " + PublicRecordCode.order(orderId)),
                Map.entry("vnp_OrderType", "other"), Map.entry("vnp_Locale", "vn"),
                Map.entry("vnp_ReturnUrl", returnUrl), Map.entry("vnp_IpAddr", ip),
                Map.entry("vnp_CreateDate", TIME.format(payment.createdAt)),
                Map.entry("vnp_ExpireDate", TIME.format(expiresAt))
        );
        String query = encoded(params);
        return paymentUrl + "?" + query + "&vnp_SecureHash=" + sign(query);
    }

    boolean validCallback(Map<String, String> params) {
        if (secret.isBlank() || !tmnCode.equals(params.get("vnp_TmnCode"))) return false;
        var signed = new TreeMap<>(params);
        String signature = signed.remove("vnp_SecureHash");
        signed.remove("vnp_SecureHashType");
        signed.keySet().removeIf(key -> !key.startsWith("vnp_"));
        return validSignature(encoded(signed), signature);
    }

    URI resultLocation(Long orderId, String outcome) {
        String query = (outcome != null && !outcome.isBlank()) ? "?payment=" + encode(outcome) : "";
        return URI.create(frontendUrl + (orderId == null ? "/orders" : "/orders/" + orderId) + query);
    }

    enum Outcome { PAID, UNPAID, UNKNOWN }
    record Query(String reference, BigDecimal amount, Instant createdAt) {}
    record Result(Outcome outcome, String transactionRef) {}

    @SuppressWarnings("unchecked")
    Result query(Query query) {
        requireConfigured();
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
        Map<String, Object> result = client.post().body(fields).retrieve().body(Map.class);

        if (result == null || !tmnCode.equals(value(result, "vnp_TmnCode"))
                || !query.reference().equals(value(result, "vnp_TxnRef"))) {
            return new Result(Outcome.UNKNOWN, null);
        }
        String payload = java.util.Arrays.stream(QUERY_RESPONSE_FIELDS)
                .map(key -> value(result, key)).collect(Collectors.joining("|"));
        String signature = value(result, "vnp_SecureHash");
        boolean verified = validSignature(payload, signature)
                || (!result.containsKey("vnp_PromotionCode") && !result.containsKey("vnp_PromotionAmount")
                && validSignature(payload.substring(0, payload.length() - 2), signature));
        if (!verified) return new Result(Outcome.UNKNOWN, null);

        String code = value(result, "vnp_ResponseCode");
        if ("91".equals(code)) return new Result(Outcome.UNPAID, null);
        if (!"00".equals(code) || !amount(query.amount()).equals(value(result, "vnp_Amount"))) {
            return new Result(Outcome.UNKNOWN, null);
        }
        String status = value(result, "vnp_TransactionStatus");
        String reference = value(result, "vnp_TransactionNo");
        if ("00".equals(status) && reference.matches("[0-9]{1,100}")) return new Result(Outcome.PAID, reference);
        return new Result("02".equals(status) ? Outcome.UNPAID : Outcome.UNKNOWN, null);
    }

    static String amount(BigDecimal amount) {
        return amount.movePointRight(2).toBigIntegerExact().toString();
    }

    private static String value(Map<String, Object> map, String field) {
        return java.util.Objects.toString(map.get(field), "");
    }

    private boolean validSignature(String payload, String signature) {
        return signature != null && MessageDigest.isEqual(
                sign(payload).getBytes(StandardCharsets.US_ASCII),
                signature.toLowerCase(java.util.Locale.ROOT).getBytes(StandardCharsets.US_ASCII));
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

    private static String encoded(Map<String, String> params) {
        return new TreeMap<>(params).entrySet().stream()
                .filter(entry -> entry.getValue() != null && !entry.getValue().isEmpty())
                .map(entry -> encode(entry.getKey()) + "=" + encode(entry.getValue()))
                .collect(Collectors.joining("&"));
    }

    private static String encode(String value) {
        return URLEncoder.encode(value, StandardCharsets.UTF_8);
    }
}
