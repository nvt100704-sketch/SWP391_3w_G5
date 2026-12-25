package com.bookstore.mapper;

import com.bookstore.dto.response.ReviewReplyResponse;
import com.bookstore.dto.response.ReviewResponse;
import com.bookstore.entity.Customer;
import com.bookstore.entity.Product;
import com.bookstore.entity.Review;
import com.bookstore.entity.ReviewReply;

import java.util.List;
import java.util.Map;

public final class FeedbackMapper {

    private FeedbackMapper() {
    }

    public static ReviewReplyResponse toReplyResponse(ReviewReply reply, boolean includeAdminMeta) {
        if (reply == null) {
            return null;
        }
        Long staffId = reply.getRepliedBy() != null ? reply.getRepliedBy().getStaffId() : null;
        String staffEmail = includeAdminMeta && reply.getRepliedBy() != null
                ? reply.getRepliedBy().getEmail()
                : null;

        return new ReviewReplyResponse(
                reply.getReplyId(),
                staffId,
                staffEmail,
                reply.getContent(),
                reply.getCreatedAt()
        );
    }

    public static ReviewResponse toResponse(
            Review review,
            ReviewReply reply,
            Long currentCustomerId,
            boolean includeAdminMeta
    ) {
        Customer customer = review.getCustomer();
        Product product = review.getProduct();

        boolean isOwnReview = currentCustomerId != null
                && customer != null
                && currentCustomerId.equals(customer.getCustomerId());

        String customerDisplayName = resolveCustomerDisplayName(customer);
        String customerEmail = includeAdminMeta && customer != null ? customer.getEmail() : null;
        String moderatedByEmail = includeAdminMeta && review.getModeratedBy() != null
                ? review.getModeratedBy().getEmail()
                : null;

        return new ReviewResponse(
                review.getReviewId(),
                product != null ? product.getProductId() : null,
                product != null ? product.getName() : null,
                product != null ? product.getImageUrl() : null,
                customer != null ? customer.getCustomerId() : null,
                customerDisplayName,
                customerEmail,
                review.getRating() != null ? review.getRating().intValue() : 0,
                review.getContent(),
                review.getStatus(),
                review.getCreatedAt(),
                moderatedByEmail,
                includeAdminMeta ? review.getModeratedAt() : null,
                toReplyResponse(reply, includeAdminMeta),
                isOwnReview
        );
    }

    public static List<ReviewResponse> toResponseList(
            List<Review> reviews,
            Map<Long, ReviewReply> replyMap,
            Long currentCustomerId,
            boolean includeAdminMeta
    ) {
        return reviews.stream()
                .map(review -> toResponse(
                        review,
                        replyMap.get(review.getReviewId()),
                        currentCustomerId,
                        includeAdminMeta
                ))
                .toList();
    }

    private static String resolveCustomerDisplayName(Customer customer) {
        if (customer == null) {
            return null;
        }
        if (customer.getFullName() != null && !customer.getFullName().isBlank()) {
            return customer.getFullName();
        }
        return customer.getEmail();
    }
}
