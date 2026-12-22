package com.bookstore.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;

@Component
public class OtpStore {

    private static final SecureRandom RANDOM = new SecureRandom();
    private static final long RESEND_COOLDOWN_SECONDS = 60;
    private static final String RESET_PREFIX = "RESET_PASSWORD:";

    private final Map<String, PendingRegistration> store = new ConcurrentHashMap<>();
    private final Map<String, ResetOtpEntry> resetStore = new ConcurrentHashMap<>();
    private final long ttlSeconds;

    public OtpStore(@Value("${app.otp.ttl-minutes:5}") long ttlMinutes) {
        this.ttlSeconds = ttlMinutes * 60;
    }

    public String savePendingRegistration(
            String fullName,
            String email,
            String phone,
            String passwordHash
    ) {
        String normalizedEmail = normalize(email);
        String otp = generateOtp();
        Instant now = Instant.now();
        store.put(
                normalizedEmail,
                new PendingRegistration(fullName, normalizedEmail, phone, passwordHash, otp, now.plusSeconds(ttlSeconds), now)
        );
        return otp;
    }

    public Optional<PendingRegistration> getPending(String email) {
        String normalizedEmail = normalize(email);
        PendingRegistration entry = store.get(normalizedEmail);
        if (entry == null || Instant.now().isAfter(entry.expiresAt())) {
            store.remove(normalizedEmail);
            return Optional.empty();
        }
        return Optional.of(entry);
    }

    public Optional<PendingRegistration> verifyAndConsumePending(String email, String otp) {
        String normalizedEmail = normalize(email);
        PendingRegistration entry = store.get(normalizedEmail);
        if (entry == null || Instant.now().isAfter(entry.expiresAt())) {
            store.remove(normalizedEmail);
            return Optional.empty();
        }
        if (!entry.otp().equals(otp)) {
            return Optional.empty();
        }
        store.remove(normalizedEmail);
        return Optional.of(entry);
    }

    public String refreshOtp(String email) {
        String normalizedEmail = normalize(email);
        PendingRegistration existing = store.get(normalizedEmail);
        if (existing == null) {
            throw new IllegalStateException("No pending registration found for " + normalizedEmail);
        }
        String otp = generateOtp();
        Instant now = Instant.now();
        store.put(
                normalizedEmail,
                new PendingRegistration(
                        existing.fullName(),
                        existing.email(),
                        existing.phone(),
                        existing.passwordHash(),
                        otp,
                        now.plusSeconds(ttlSeconds),
                        now
                )
        );
        return otp;
    }

    public long remainingCooldownSeconds(String email) {
        PendingRegistration entry = store.get(normalize(email));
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

    // --- Password Reset OTP (isolated by RESET_PASSWORD: prefix) ---

    public String generateResetOtp(String email) {
        String key = resetKey(email);
        String otp = generateOtp();
        Instant now = Instant.now();
        resetStore.put(key, new ResetOtpEntry(otp, now.plusSeconds(ttlSeconds), now));
        return otp;
    }

    public boolean verifyAndConsumeResetOtp(String email, String otp) {
        String key = resetKey(email);
        ResetOtpEntry entry = resetStore.get(key);
        if (entry == null || Instant.now().isAfter(entry.expiresAt())) {
            resetStore.remove(key);
            return false;
        }
        if (!entry.otp().equals(otp)) {
            return false;
        }
        resetStore.remove(key);
        return true;
    }

    public long remainingResetCooldownSeconds(String email) {
        ResetOtpEntry entry = resetStore.get(resetKey(email));
        if (entry == null) {
            return 0;
        }
        Instant allowedAt = entry.sentAt().plusSeconds(RESEND_COOLDOWN_SECONDS);
        long remaining = Duration.between(Instant.now(), allowedAt).getSeconds();
        return Math.max(0, remaining);
    }

    public void invalidateResetOtp(String email) {
        resetStore.remove(resetKey(email));
    }

    Optional<String> getResetOtpForTest(String email) {
        ResetOtpEntry entry = resetStore.get(resetKey(email));
        return entry == null ? Optional.empty() : Optional.of(entry.otp());
    }

    void saveResetOtpForTest(String email, String otp, Instant expiresAt, Instant sentAt) {
        resetStore.put(resetKey(email), new ResetOtpEntry(otp, expiresAt, sentAt));
    }

    void savePendingForTest(
            String fullName,
            String email,
            String phone,
            String passwordHash,
            String otp,
            Instant expiresAt,
            Instant sentAt
    ) {
        String normalizedEmail = normalize(email);
        store.put(normalizedEmail, new PendingRegistration(fullName, normalizedEmail, phone, passwordHash, otp, expiresAt, sentAt));
    }

    private String generateOtp() {
        return String.format("%06d", RANDOM.nextInt(1_000_000));
    }

    private String normalize(String email) {
        return email.trim().toLowerCase();
    }

    private String resetKey(String email) {
        return RESET_PREFIX + normalize(email);
    }

    private record ResetOtpEntry(String otp, Instant expiresAt, Instant sentAt) {
    }

    public record PendingRegistration(
            String fullName,
            String email,
            String phone,
            String passwordHash,
            String otp,
            Instant expiresAt,
            Instant sentAt
    ) {
    }
}
