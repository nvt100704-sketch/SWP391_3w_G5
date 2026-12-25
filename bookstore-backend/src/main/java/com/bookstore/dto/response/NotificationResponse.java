package com.bookstore.dto.response;

import org.springframework.data.domain.Page;

import java.time.Instant;
import java.util.List;

public final class NotificationResponse {

    private NotificationResponse() {}

    public record InboxItem(Long notificationId, String title, String message, Instant createdAt, boolean read) {}

    public record UnreadCount(long count) {}

    public record StaffItem(
            Long notificationId,
            String title,
            String message,
            Instant createdAt,
            Recipient recipient,
            String creatorEmail
    ) {}

    public record Recipient(Long customerId, String fullName, String email) {}

    public record Sent(int recipientCount) {}

    public record Paged<T>(List<T> items, int page, int totalPages, long totalElements) {
        public static <T> Paged<T> from(Page<T> page) {
            return new Paged<>(page.getContent(), page.getNumber(), page.getTotalPages(), page.getTotalElements());
        }
    }
}
