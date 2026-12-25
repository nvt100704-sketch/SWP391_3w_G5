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

    // Công khai: Xem danh sách đánh giá hiển thị của 1 sản phẩm + quyền đánh giá của khách đang đăng nhập
    @GetMapping("/api/products/{productId}/reviews")
    public ResponseEntity<ProductReviewsResponse> getProductReviews(
            @PathVariable Long productId,
            Authentication authentication
    ) {
        String customerEmail = extractCustomerEmail(authentication);
        return ResponseEntity.ok(feedbackService.getProductReviews(productId, customerEmail));
    }

    // UC-14.1: Xem danh sách đánh giá của chính mình
    @GetMapping("/api/reviews/me")
    public ResponseEntity<List<ReviewResponse>> getOwnReviews(Authentication authentication) {
        return ResponseEntity.ok(feedbackService.getOwnReviews(authentication.getName()));
    }

    // UC-14.2: Tạo đánh giá mới
    @PostMapping("/api/reviews")
    public ResponseEntity<ReviewResponse> createReview(
            Authentication authentication,
            @Valid @RequestBody CreateReviewRequest request
    ) {
        ReviewResponse created = feedbackService.createReview(authentication.getName(), request);
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }

    // UC-14.3: Chỉnh sửa đánh giá của chính mình (chặn nếu đã bị ẩn hoặc đã được cửa hàng phản hồi)
    @PutMapping("/api/reviews/{reviewId}")
    public ResponseEntity<ReviewResponse> updateOwnReview(
            Authentication authentication,
            @PathVariable Long reviewId,
            @Valid @RequestBody UpdateReviewRequest request
    ) {
        return ResponseEntity.ok(feedbackService.updateOwnReview(authentication.getName(), reviewId, request));
    }

    // ==================== STAFF / ADMIN (UC-24) ====================

    // UC-24.1: Xem và lọc danh sách đánh giá
    @GetMapping("/api/admin/reviews")
    public ResponseEntity<List<ReviewResponse>> getAdminReviews(
            @RequestParam(required = false) String status,
            @RequestParam(required = false) Integer rating,
            @RequestParam(required = false) String keyword
    ) {
        return ResponseEntity.ok(feedbackService.getAdminReviews(status, rating, keyword));
    }

    // UC-24.2: Ẩn đánh giá
    @PatchMapping("/api/admin/reviews/{reviewId}/hide")
    public ResponseEntity<ReviewResponse> hideReview(
            Authentication authentication,
            @PathVariable Long reviewId
    ) {
        return ResponseEntity.ok(feedbackService.hideReview(authentication.getName(), reviewId));
    }

    // UC-24.2: Hiện lại đánh giá đã ẩn
    @PatchMapping("/api/admin/reviews/{reviewId}/unhide")
    public ResponseEntity<ReviewResponse> unhideReview(
            Authentication authentication,
            @PathVariable Long reviewId
    ) {
        return ResponseEntity.ok(feedbackService.unhideReview(authentication.getName(), reviewId));
    }

    // UC-24.3: Gửi phản hồi chính thức cho đánh giá (mỗi đánh giá tối đa 1 phản hồi)
    @PostMapping("/api/admin/reviews/{reviewId}/reply")
    public ResponseEntity<ReviewResponse> replyToReview(
            Authentication authentication,
            @PathVariable Long reviewId,
            @Valid @RequestBody ReplyReviewRequest request
    ) {
        ReviewResponse replied = feedbackService.replyToReview(authentication.getName(), reviewId, request);
        return ResponseEntity.status(HttpStatus.CREATED).body(replied);
    }

    private String extractCustomerEmail(Authentication authentication) {
        if (authentication == null) {
            return null;
        }
        boolean isCustomer = authentication.getAuthorities().stream()
                .anyMatch(authority -> "ROLE_CUSTOMER".equals(authority.getAuthority()));
        return isCustomer ? authentication.getName() : null;
    }
}
