package com.bookstore.controller;
import com.bookstore.dto.request.CreateReviewRequest;
import com.bookstore.dto.request.ReplyReviewRequest;
import com.bookstore.dto.request.UpdateReviewRequest;
import com.bookstore.dto.response.ProductReviewsResponse;
import com.bookstore.dto.response.ReviewResponse;
import com.bookstore.service.FeedbackService;

import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
public class FeedbackController {

    private final FeedbackService feedbackService;

    public FeedbackController(FeedbackService feedbackService) {
        this.feedbackService = feedbackService;
    }

    // ==================== CUSTOMER (UC-14) ====================

    // Public: View visible reviews on a product + customer's review eligibility
    @GetMapping("/api/products/{productId}/reviews")
    public ResponseEntity<ProductReviewsResponse> getProductReviews(
            @PathVariable Long productId,
            Authentication authentication
    ) {
        String customerEmail = null;
        if (authentication != null && authentication.getAuthorities().stream()
                .anyMatch(a -> "ROLE_CUSTOMER".equals(a.getAuthority()))) {
            customerEmail = authentication.getName();
        }
        return ResponseEntity.ok(feedbackService.getProductReviews(productId, customerEmail));
    }

    // UC-14.1: View Own Feedback
    @GetMapping("/api/reviews/me")
    public ResponseEntity<List<ReviewResponse>> getOwnReviews(Authentication authentication) {
        return ResponseEntity.ok(feedbackService.getOwnReviews(authentication.getName()));
    }

    // UC-14.2: Create Feedback
    @PostMapping("/api/reviews")
    public ResponseEntity<ReviewResponse> createReview(
            Authentication authentication,
            @Valid @RequestBody CreateReviewRequest request
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(feedbackService.createReview(authentication.getName(), request));
    }

    // UC-14.3: Update Own Feedback
    @PutMapping("/api/reviews/{reviewId}")
    public ResponseEntity<ReviewResponse> updateOwnReview(
            Authentication authentication,
            @PathVariable Long reviewId,
            @Valid @RequestBody UpdateReviewRequest request
    ) {
        return ResponseEntity.ok(feedbackService.updateOwnReview(authentication.getName(), reviewId, request));
    }

    // ==================== STAFF / ADMIN (UC-24) ====================

    // UC-24.1: View Feedback
    @GetMapping("/api/admin/reviews")
    public ResponseEntity<List<ReviewResponse>> getAdminReviews(
            @RequestParam(required = false) String status,
            @RequestParam(required = false) Integer rating,
            @RequestParam(required = false) String keyword
    ) {
        return ResponseEntity.ok(feedbackService.getAdminReviews(status, rating, keyword));
    }

    // UC-24.2: Hide Feedback
    @PatchMapping("/api/admin/reviews/{reviewId}/hide")
    public ResponseEntity<ReviewResponse> hideReview(
            Authentication authentication,
            @PathVariable Long reviewId
    ) {
        return ResponseEntity.ok(feedbackService.hideReview(authentication.getName(), reviewId));
    }

    // Restore hidden feedback back to VISIBLE
    @PatchMapping("/api/admin/reviews/{reviewId}/unhide")
    public ResponseEntity<ReviewResponse> unhideReview(
            Authentication authentication,
            @PathVariable Long reviewId
    ) {
        return ResponseEntity.ok(feedbackService.unhideReview(authentication.getName(), reviewId));
    }

    // UC-24.3: Reply to Feedback
    @PostMapping("/api/admin/reviews/{reviewId}/reply")
    public ResponseEntity<ReviewResponse> replyToReview(
            Authentication authentication,
            @PathVariable Long reviewId,
            @Valid @RequestBody ReplyReviewRequest request
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(feedbackService.replyToReview(authentication.getName(), reviewId, request));
    }
}
