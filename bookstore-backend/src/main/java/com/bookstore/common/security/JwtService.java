package com.bookstore.common.security;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Instant;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;

@Service
public class JwtService {

    private static final String HMAC_ALG = "HmacSHA256";
    private static final Base64.Encoder URL_ENCODER = Base64.getUrlEncoder().withoutPadding();
    private static final Base64.Decoder URL_DECODER = Base64.getUrlDecoder();

    private final byte[] secretBytes;
    private final long expirationMs;
    private final ObjectMapper objectMapper;

    public JwtService(
            @Value("${app.jwt.secret:bookstore-dev-jwt-secret-key-at-least-32-chars}") String secret,
            @Value("${app.jwt.expiration-ms:86400000}") long expirationMs,
            ObjectMapper objectMapper
    ) {
        this.secretBytes = secret.getBytes(StandardCharsets.UTF_8);
        this.expirationMs = expirationMs;
        this.objectMapper = objectMapper;
    }

    public String generateToken(Long userId, String email, String role) {
        return generateToken(userId, email, role, 0L);
    }

    public String generateToken(Long userId, String email, String role, long authVersion) {
        try {
            long nowSeconds = Instant.now().getEpochSecond();
            long expSeconds = nowSeconds + (expirationMs / 1000);

            Map<String, Object> header = Map.of("alg", "HS256", "typ", "JWT");
            Map<String, Object> payload = new LinkedHashMap<>();
            payload.put("sub", email);
            payload.put("userId", userId);
            payload.put("role", role);
            payload.put("jti", UUID.randomUUID().toString());
            if ("CUSTOMER".equals(role)) payload.put("authVersion", authVersion);
            payload.put("iat", nowSeconds);
            payload.put("exp", expSeconds);

            String encodedHeader = URL_ENCODER.encodeToString(objectMapper.writeValueAsBytes(header));
            String encodedPayload = URL_ENCODER.encodeToString(objectMapper.writeValueAsBytes(payload));
            String signingInput = encodedHeader + "." + encodedPayload;
            String signature = sign(signingInput);

            return signingInput + "." + signature;
        } catch (Exception ex) {
            throw new IllegalStateException("Failed to generate JWT token", ex);
        }
    }

    public JwtClaims parseAndValidate(String token) {
        try {
            if (token == null || token.isBlank()) {
                return null;
            }
            String[] parts = token.split("\\.");
            if (parts.length != 3) {
                return null;
            }

            String signingInput = parts[0] + "." + parts[1];
            String expectedSig = sign(signingInput);
            if (!MessageDigest.isEqual(
                    expectedSig.getBytes(StandardCharsets.UTF_8),
                    parts[2].getBytes(StandardCharsets.UTF_8))) {
                return null;
            }

            byte[] payloadBytes = URL_DECODER.decode(parts[1]);
            Map<String, Object> claims = objectMapper.readValue(payloadBytes, new TypeReference<>() {});

            Object expObj = claims.get("exp");
            if (!(expObj instanceof Number expNum)) {
                return null;
            }
            if (Instant.now().getEpochSecond() >= expNum.longValue()) {
                return null;
            }

            String email = (String) claims.get("sub");
            String role = (String) claims.get("role");
            Object userIdObj = claims.get("userId");
            if (email == null || role == null || !(userIdObj instanceof Number userIdNum)) {
                return null;
            }

            Object version = claims.get("authVersion");
            if (version != null && !(version instanceof Number)) return null;
            long authVersion = version == null ? 0L : ((Number) version).longValue();
            if (authVersion < 0L) return null;
            return new JwtClaims(userIdNum.longValue(), email, role, Instant.ofEpochSecond(expNum.longValue()), authVersion);
        } catch (Exception ex) {
            return null;
        }
    }

    public long getExpirationSeconds() {
        return expirationMs / 1000;
    }

    private String sign(String data) throws Exception {
        Mac mac = Mac.getInstance(HMAC_ALG);
        mac.init(new SecretKeySpec(secretBytes, HMAC_ALG));
        byte[] rawSig = mac.doFinal(data.getBytes(StandardCharsets.UTF_8));
        return URL_ENCODER.encodeToString(rawSig);
    }

    public record JwtClaims(Long userId, String email, String role, Instant expiresAt, long authVersion) {
    }
}
