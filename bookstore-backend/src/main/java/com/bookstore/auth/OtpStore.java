package com.bookstore.auth;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.security.SecureRandom;
import java.time.Instant;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

@Component
public class OtpStore {

    private static final SecureRandom RANDOM = new SecureRandom();
    private final Map<String, OtpEntry> store = new ConcurrentHashMap<>();
    private final long ttlSeconds;

    public OtpStore(@Value("${app.otp.ttl-minutes:5}") long ttlMinutes) {
        this.ttlSeconds = ttlMinutes * 60;
    }

    public String generateAndSave(String email) {
        String normalizedEmail = normalize(email);
        String otp = String.format("%06d", RANDOM.nextInt(1_000_000));
        store.put(normalizedEmail, new OtpEntry(otp, Instant.now().plusSeconds(ttlSeconds)));
        return otp;
    }

    public boolean verify(String email, String otp) {
        String normalizedEmail = normalize(email);
        OtpEntry entry = store.get(normalizedEmail);
        if (entry == null || Instant.now().isAfter(entry.expiresAt())) {
            store.remove(normalizedEmail);
            return false;
        }
        return entry.otp().equals(otp);
    }

    public void invalidate(String email) {
        store.remove(normalize(email));
    }

    private String normalize(String email) {
        return email.trim().toLowerCase();
    }

    private record OtpEntry(String otp, Instant expiresAt) {
    }
}
