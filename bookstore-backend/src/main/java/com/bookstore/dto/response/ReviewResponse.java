package com.bookstore.dto.response;

import java.time.LocalDateTime;

public record ReviewResponse(
        Long reviewId,
        Long productId,
        String productName,
        String productImageUrl,
        Long customerId,
        String customerName,
        String customerEmail,
        int rating,
        String content,
        String status,
        LocalDateTime createdAt,
        String moderatedByEmail,
        LocalDateTime moderatedAt,
        ReviewReplyResponse reply,
        boolean ownReview
) {
}
