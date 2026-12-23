package com.bookstore.service;
import com.bookstore.dto.request.CreateReviewRequest;
import com.bookstore.dto.request.ReplyReviewRequest;
import com.bookstore.dto.request.UpdateReviewRequest;
import com.bookstore.dto.response.ProductReviewsResponse;
import com.bookstore.dto.response.ReviewReplyResponse;
import com.bookstore.dto.response.ReviewResponse;
import com.bookstore.entity.Review;
import com.bookstore.entity.ReviewReply;
import com.bookstore.repository.ReviewReplyRepository;
import com.bookstore.repository.ReviewRepository;

import com.bookstore.exception.BusinessException;
import com.bookstore.entity.Customer;
import com.bookstore.repository.CustomerRepository;
import com.bookstore.entity.ShopOrder;
import com.bookstore.entity.Product;
import com.bookstore.repository.ProductRepository;
import com.bookstore.repository.AdminRepository;
import com.bookstore.entity.Staff;
import com.bookstore.repository.StaffRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.Collections;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
public class FeedbackService {

    private static final String STATUS_VISIBLE = "VISIBLE";
    private static final String STATUS_HIDDEN = "HIDDEN";

    private final ReviewRepository reviewRepository;
    private final ReviewReplyRepository reviewReplyRepository;
    private final CustomerRepository customerRepository;
    private final ProductRepository productRepository;
    private final StaffRepository staffRepository;
    private final AdminRepository adminRepository;

    public FeedbackService(
            ReviewRepository reviewRepository,
            ReviewReplyRepository reviewReplyRepository,
            CustomerRepository customerRepository,
            ProductRepository productRepository,
            StaffRepository staffRepository,
            AdminRepository adminRepository
    ) {
        this.reviewRepository = reviewRepository;
        this.reviewReplyRepository = reviewReplyRepository;
        this.customerRepository = customerRepository;
        this.productRepository = productRepository;
        this.staffRepository = staffRepository;
        this.adminRepository = adminRepository;
    }

    // ==================== CUSTOMER (UC-14) ====================

    // Public product reviews + customer eligibility (for ProductDetailPage)
    @Transactional(readOnly = true)
    public ProductReviewsResponse getProductReviews(Long productId, String customerEmail) {
        productRepository.findByProductIdAndDeletedAtIsNullAndStatusIn(productId, List.of("ACTIVE"))
                .orElseThrow(() -> new BusinessException("Không tìm thấy sản phẩm", HttpStatus.NOT_FOUND));

        Long currentCustomerId = null;
        if (customerEmail != null && !customerEmail.isBlank()) {
            currentCustomerId = customerRepository.findByEmailIgnoreCaseAndDeletedAtIsNull(customerEmail)
                    .map(Customer::getCustomerId)
                    .orElse(null);
        }

        List<Review> visibleReviews = reviewRepository.findVisibleByProductId(productId);
        Map<Long, ReviewReply> replyMap = loadRepliesMap(visibleReviews);
        Long finalCustomerId = currentCustomerId;
        List<ReviewResponse> items = visibleReviews.stream()
                .map(r -> toResponse(r, replyMap.get(r.getReviewId()), finalCustomerId, false))
                .toList();

        double averageRating = visibleReviews.isEmpty()
                ? 0.0
                : Math.round(
                        visibleReviews.stream()
                                .mapToInt(r -> r.getRating().intValue())
                                .average()
                                .orElse(0.0) * 10.0
                ) / 10.0;

        boolean hasOrdered = false;
        boolean canReview = false;
        ReviewResponse myReview = null;

        if (currentCustomerId != null) {
            hasOrdered = reviewRepository.hasCustomerDeliveredProduct(
                    currentCustomerId, productId, ShopOrder.Status.DELIVERED
            );
            Optional<Review> existing = reviewRepository
                    .findByCustomerCustomerIdAndProductProductIdAndDeletedAtIsNull(currentCustomerId, productId);
            if (existing.isPresent()) {
                Review own = existing.get();
                ReviewReply ownReply = replyMap.containsKey(own.getReviewId())
                        ? replyMap.get(own.getReviewId())
                        : reviewReplyRepository.findByReviewIdWithStaff(own.getReviewId()).orElse(null);
                myReview = toResponse(own, ownReply, currentCustomerId, false);
            } else {
                boolean hasAnyReview = reviewRepository
                        .existsByCustomerCustomerIdAndProductProductId(currentCustomerId, productId);
                canReview = hasOrdered && !hasAnyReview;
            }
        }

        return new ProductReviewsResponse(
                averageRating,
                items.size(),
                hasOrdered,
                canReview,
                myReview,
                items
        );
    }

    // UC-14.1: View Own Feedback
    @Transactional(readOnly = true)
    public List<ReviewResponse> getOwnReviews(String customerEmail) {
        Customer customer = getActiveCustomer(customerEmail);
        List<Review> ownReviews = reviewRepository.findOwnReviews(customer.getCustomerId());
        Map<Long, ReviewReply> replyMap = loadRepliesMap(ownReviews);
        return ownReviews.stream()
                .map(r -> toResponse(r, replyMap.get(r.getReviewId()), customer.getCustomerId(), false))
                .toList();
    }

    // UC-14.2: Create Feedback
    @Transactional
    public ReviewResponse createReview(String customerEmail, CreateReviewRequest request) {
        Customer customer = getActiveCustomer(customerEmail);
        Product product = productRepository.findByProductIdAndDeletedAtIsNull(request.productId())
                .orElseThrow(() -> new BusinessException("Không tìm thấy sản phẩm để đánh giá", HttpStatus.NOT_FOUND));

        boolean hasDeliveredOrder = reviewRepository.hasCustomerDeliveredProduct(
                customer.getCustomerId(), product.getProductId(), ShopOrder.Status.DELIVERED
        );
        if (!hasDeliveredOrder) {
            throw new BusinessException(
                    "Bạn chỉ có thể gửi đánh giá sau khi đơn hàng chứa sản phẩm này đã được giao thành công",
                    HttpStatus.FORBIDDEN
            );
        }

        if (reviewRepository.existsByCustomerCustomerIdAndProductProductId(
                customer.getCustomerId(), product.getProductId())) {
            throw new BusinessException(
                    "Bạn đã đánh giá sản phẩm này rồi. Bạn có thể chỉnh sửa đánh giá của mình.",
                    HttpStatus.CONFLICT
            );
        }

        String trimmedContent = request.content().trim();
        if (trimmedContent.isEmpty()) {
            throw new BusinessException("Nội dung đánh giá không được để trống", HttpStatus.BAD_REQUEST);
        }

        Review review = new Review();
        review.setCustomer(customer);
        review.setProduct(product);
        review.setRating(request.rating().shortValue());
        review.setContent(trimmedContent);
        review.setStatus(STATUS_VISIBLE);

        Review saved = reviewRepository.save(review);
        return toResponse(saved, null, customer.getCustomerId(), false);
    }

    // UC-14.3: Update Own Feedback
    @Transactional
    public ReviewResponse updateOwnReview(String customerEmail, Long reviewId, UpdateReviewRequest request) {
        Customer customer = getActiveCustomer(customerEmail);
        Review review = reviewRepository.findByReviewIdAndDeletedAtIsNull(reviewId)
                .orElseThrow(() -> new BusinessException("Không tìm thấy đánh giá", HttpStatus.NOT_FOUND));

        if (!review.getCustomer().getCustomerId().equals(customer.getCustomerId())) {
            throw new BusinessException("Bạn không có quyền chỉnh sửa đánh giá này", HttpStatus.FORBIDDEN);
        }

        if (STATUS_HIDDEN.equalsIgnoreCase(review.getStatus())) {
            throw new BusinessException(
                    "Đánh giá này đã bị ẩn bởi nhân viên nên không thể chỉnh sửa",
                    HttpStatus.BAD_REQUEST
            );
        }

        String trimmedContent = request.content().trim();
        if (trimmedContent.isEmpty()) {
            throw new BusinessException("Nội dung đánh giá không được để trống", HttpStatus.BAD_REQUEST);
        }

        review.setRating(request.rating().shortValue());
        review.setContent(trimmedContent);

        Review saved = reviewRepository.save(review);
        ReviewReply reply = reviewReplyRepository.findByReviewIdWithStaff(saved.getReviewId()).orElse(null);
        return toResponse(saved, reply, customer.getCustomerId(), false);
    }

    // ==================== STAFF / ADMIN (UC-24) ====================

    // UC-24.1: View Feedback
    @Transactional(readOnly = true)
    public List<ReviewResponse> getAdminReviews(String status, Integer rating, String keyword) {
        String normalizedStatus = normalizeFilter(status);
        if (normalizedStatus != null) {
            normalizedStatus = normalizedStatus.toUpperCase(Locale.ROOT);
            if (!STATUS_VISIBLE.equals(normalizedStatus) && !STATUS_HIDDEN.equals(normalizedStatus)) {
                throw new BusinessException(
                        "Trạng thái lọc không hợp lệ (chỉ nhận VISIBLE hoặc HIDDEN)",
                        HttpStatus.BAD_REQUEST
                );
            }
        }
        if (rating != null && (rating < 1 || rating > 5)) {
            throw new BusinessException("Số sao lọc phải từ 1 đến 5", HttpStatus.BAD_REQUEST);
        }

        String normalizedKeyword = normalizeFilter(keyword);
        String lowerKeyword = normalizedKeyword == null ? null : normalizedKeyword.toLowerCase(Locale.ROOT);
        String finalStatus = normalizedStatus;

        List<Review> filtered = reviewRepository.findAllForModeration()
                .stream()
                .filter(r -> finalStatus == null || finalStatus.equalsIgnoreCase(r.getStatus()))
                .filter(r -> rating == null || (r.getRating() != null && r.getRating().intValue() == rating))
                .filter(r -> lowerKeyword == null
                        || containsIgnoreCase(r.getProduct() != null ? r.getProduct().getName() : null, lowerKeyword)
                        || containsIgnoreCase(r.getCustomer() != null ? r.getCustomer().getFullName() : null, lowerKeyword)
                        || containsIgnoreCase(r.getCustomer() != null ? r.getCustomer().getEmail() : null, lowerKeyword)
                        || containsIgnoreCase(r.getContent(), lowerKeyword))
                .toList();

        Map<Long, ReviewReply> replyMap = loadRepliesMap(filtered);
        return filtered.stream()
                .map(r -> toResponse(r, replyMap.get(r.getReviewId()), null, true))
                .toList();
    }

    // UC-24.2: Hide Feedback
    @Transactional
    public ReviewResponse hideReview(String actorEmail, Long reviewId) {
        Staff moderator = resolveModeratorStaff(actorEmail);
        Review review = reviewRepository.findByReviewIdAndDeletedAtIsNull(reviewId)
                .orElseThrow(() -> new BusinessException("Không tìm thấy đánh giá", HttpStatus.NOT_FOUND));

        if (STATUS_HIDDEN.equalsIgnoreCase(review.getStatus())) {
            throw new BusinessException("Đánh giá này đã được ẩn trước đó", HttpStatus.CONFLICT);
        }

        review.setStatus(STATUS_HIDDEN);
        review.setModeratedBy(moderator);
        review.setModeratedAt(LocalDateTime.now());

        Review saved = reviewRepository.save(review);
        ReviewReply reply = reviewReplyRepository.findByReviewIdWithStaff(saved.getReviewId()).orElse(null);
        return toResponse(saved, reply, null, true);
    }

    // Restore hidden feedback back to VISIBLE
    @Transactional
    public ReviewResponse unhideReview(String actorEmail, Long reviewId) {
        Staff moderator = resolveModeratorStaff(actorEmail);
        Review review = reviewRepository.findByReviewIdAndDeletedAtIsNull(reviewId)
                .orElseThrow(() -> new BusinessException("Không tìm thấy đánh giá", HttpStatus.NOT_FOUND));

        review.setStatus(STATUS_VISIBLE);
        review.setModeratedBy(moderator);
        review.setModeratedAt(LocalDateTime.now());

        Review saved = reviewRepository.save(review);
        ReviewReply reply = reviewReplyRepository.findByReviewIdWithStaff(saved.getReviewId()).orElse(null);
        return toResponse(saved, reply, null, true);
    }

    // UC-24.3: Reply to Feedback (single staff reply per review per UQ(review_id))
    @Transactional
    public ReviewResponse replyToReview(String actorEmail, Long reviewId, ReplyReviewRequest request) {
        Staff staff = resolveModeratorStaff(actorEmail);
        Review review = reviewRepository.findByReviewIdAndDeletedAtIsNull(reviewId)
                .orElseThrow(() -> new BusinessException("Không tìm thấy đánh giá để phản hồi", HttpStatus.NOT_FOUND));

        if (reviewReplyRepository.existsByReviewReviewId(reviewId)) {
            throw new BusinessException("Đánh giá này đã có phản hồi rồi", HttpStatus.CONFLICT);
        }

        String trimmedContent = request.content().trim();
        if (trimmedContent.isEmpty()) {
            throw new BusinessException("Nội dung phản hồi không được để trống", HttpStatus.BAD_REQUEST);
        }

        ReviewReply reply = new ReviewReply();
        reply.setReview(review);
        reply.setRepliedBy(staff);
        reply.setContent(trimmedContent);
        ReviewReply savedReply = reviewReplyRepository.save(reply);

        return toResponse(review, savedReply, null, true);
    }

    private Customer getActiveCustomer(String email) {
        Customer customer = customerRepository.findByEmailIgnoreCaseAndDeletedAtIsNull(email)
                .orElseThrow(() -> new BusinessException("Không tìm thấy tài khoản khách hàng", HttpStatus.NOT_FOUND));
        if (!"ACTIVE".equals(customer.getStatus())) {
            throw new BusinessException("Tài khoản hiện đang bị khóa hoặc ngừng hoạt động", HttpStatus.FORBIDDEN);
        }
        return customer;
    }

    private Staff resolveModeratorStaff(String actorEmail) {
        return staffRepository.findByEmailIgnoreCaseAndDeletedAtIsNull(actorEmail)
                .map(s -> {
                    if (!"ACTIVE".equals(s.getStatus())) {
                        throw new BusinessException("Tài khoản nhân viên hiện không hoạt động", HttpStatus.FORBIDDEN);
                    }
                    return s;
                })
                .orElseGet(() -> {
                    var admin = adminRepository.findByEmailIgnoreCaseAndDeletedAtIsNull(actorEmail).orElse(null);
                    if (admin != null) {
                        if (!"ACTIVE".equals(admin.getStatus())) {
                            throw new BusinessException("Tài khoản quản trị viên hiện không hoạt động", HttpStatus.FORBIDDEN);
                        }
                        return staffRepository.findFirstByDeletedAtIsNullOrderByStaffIdAsc()
                                .orElseThrow(() -> new BusinessException(
                                        "Cần có ít nhất một tài khoản nhân viên hoạt động để ghi nhận kiểm duyệt",
                                        HttpStatus.BAD_REQUEST
                                ));
                    }
                    throw new BusinessException(
                            "Không tìm thấy tài khoản nhân viên hoặc quản trị viên",
                            HttpStatus.FORBIDDEN
                    );
                });
    }

    private Map<Long, ReviewReply> loadRepliesMap(List<Review> reviews) {
        if (reviews.isEmpty()) {
            return Collections.emptyMap();
        }
        List<Long> ids = reviews.stream().map(Review::getReviewId).toList();
        return reviewReplyRepository.findByReviewIdsWithStaff(ids)
                .stream()
                .collect(Collectors.toMap(rr -> rr.getReview().getReviewId(), Function.identity(), (a, b) -> a));
    }

    private String normalizeFilter(String value) {
        if (value == null || value.isBlank()) {
            return null;
        }
        return value.trim();
    }

    private boolean containsIgnoreCase(String source, String lowerKeyword) {
        return source != null && source.toLowerCase(Locale.ROOT).contains(lowerKeyword);
    }

    private ReviewResponse toResponse(
            Review review,
            ReviewReply reply,
            Long currentCustomerId,
            boolean includeAdminMeta
    ) {
        Customer c = review.getCustomer();
        Product p = review.getProduct();
        boolean isOwn = currentCustomerId != null && c != null && currentCustomerId.equals(c.getCustomerId());
        ReviewReplyResponse replyDto = reply == null
                ? null
                : new ReviewReplyResponse(
                        reply.getReplyId(),
                        reply.getRepliedBy() != null ? reply.getRepliedBy().getStaffId() : null,
                        includeAdminMeta && reply.getRepliedBy() != null ? reply.getRepliedBy().getEmail() : null,
                        reply.getContent(),
                        reply.getCreatedAt()
                );

        return new ReviewResponse(
                review.getReviewId(),
                p != null ? p.getProductId() : null,
                p != null ? p.getName() : null,
                p != null ? p.getImageUrl() : null,
                c != null ? c.getCustomerId() : null,
                c != null ? (c.getFullName() != null && !c.getFullName().isBlank() ? c.getFullName() : c.getEmail()) : null,
                includeAdminMeta && c != null ? c.getEmail() : null,
                review.getRating() != null ? review.getRating().intValue() : 0,
                review.getContent(),
                review.getStatus(),
                review.getCreatedAt(),
                includeAdminMeta && review.getModeratedBy() != null ? review.getModeratedBy().getEmail() : null,
                includeAdminMeta ? review.getModeratedAt() : null,
                replyDto,
                isOwn
        );
    }
}
