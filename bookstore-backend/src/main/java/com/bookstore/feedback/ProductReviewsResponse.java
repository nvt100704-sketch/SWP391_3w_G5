package com.bookstore.feedback;

import java.util.List;

public record ProductReviewsResponse(
        double averageRating,
        long totalReviews,
        boolean hasOrdered,
        boolean canReview,
        ReviewResponse myReview,
        List<ReviewResponse> reviews
) {
}
