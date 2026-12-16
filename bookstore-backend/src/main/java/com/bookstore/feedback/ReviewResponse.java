package com.bookstore.feedback;

import java.time.LocalDateTime;

public record ReviewResponse(
        Long reviewId,
        Long productId,
        String productName,
        String productImageUrl,
        Long customerId,
        String customerName,
        int rating,
        String content,
        String status,
        LocalDateTime createdAt,
        boolean ownReview
) {
}
