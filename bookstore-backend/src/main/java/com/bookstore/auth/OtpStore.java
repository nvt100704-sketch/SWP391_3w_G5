package com.bookstore.auth;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

@Component
public class OtpStore {

    private static final SecureRandom RANDOM = new SecureRandom();
    private static final long RESEND_COOLDOWN_SECONDS = 60;

    private final Map<String, OtpEntry> store = new ConcurrentHashMap<>();
    private final long ttlSeconds;

    public OtpStore(@Value("${app.otp.ttl-minutes:5}") long ttlMinutes) {
        this.ttlSeconds = ttlMinutes * 60;
    }

    public String generateAndSave(String email) {
        String normalizedEmail = normalize(email);
        String otp = String.format("%06d", RANDOM.nextInt(1_000_000));
        Instant now = Instant.now();
        store.put(normalizedEmail, new OtpEntry(otp, now.plusSeconds(ttlSeconds), now));
        return otp;
    }

    public boolean verifyAndConsume(String email, String otp) {
        String normalizedEmail = normalize(email);
        OtpEntry entry = store.get(normalizedEmail);
        if (entry == null || Instant.now().isAfter(entry.expiresAt())) {
            store.remove(normalizedEmail);
            return false;
        }
        if (!entry.otp().equals(otp)) {
            return false;
        }
        store.remove(normalizedEmail);
        return true;
    }

    public long remainingCooldownSeconds(String email) {
        OtpEntry entry = store.get(normalize(email));
        if (entry == null) {
            return 0;
        }
        Instant allowedAt = entry.sentAt().plusSeconds(RESEND_COOLDOWN_SECONDS);
        long remaining = Duration.between(Instant.now(), allowedAt).getSeconds();
        return Math.max(0, remaining);
    }

    public void invalidate(String email) {
        store.remove(normalize(email));
    }

    void saveForTest(String email, String otp, Instant expiresAt, Instant sentAt) {
        store.put(normalize(email), new OtpEntry(otp, expiresAt, sentAt));
    }

    private String normalize(String email) {
        return email.trim().toLowerCase();
    }

    private record OtpEntry(String otp, Instant expiresAt, Instant sentAt) {
    }
}
