package com.bookstore.service;

import com.bookstore.dto.request.CreateReviewRequest;
import com.bookstore.dto.request.ReplyReviewRequest;
import com.bookstore.dto.request.UpdateReviewRequest;
import com.bookstore.dto.response.ProductReviewsResponse;
import com.bookstore.dto.response.ReviewResponse;
import com.bookstore.entity.Admin;
import com.bookstore.entity.Customer;
import com.bookstore.entity.Product;
import com.bookstore.entity.Review;
import com.bookstore.entity.ReviewReply;
import com.bookstore.entity.ShopOrder;
import com.bookstore.entity.Staff;
import com.bookstore.exception.BusinessException;
import com.bookstore.mapper.FeedbackMapper;
import com.bookstore.repository.AdminRepository;
import com.bookstore.repository.CustomerRepository;
import com.bookstore.repository.ProductRepository;
import com.bookstore.repository.ReviewReplyRepository;
import com.bookstore.repository.ReviewRepository;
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

    private static final String STATUS_ACTIVE = "ACTIVE";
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

    // Xem danh sách đánh giá hiển thị của sản phẩm + trạng thái quyền đánh giá của khách
    @Transactional(readOnly = true)
    public ProductReviewsResponse getProductReviews(Long productId, String customerEmail) {
        // 1. Kiểm tra sản phẩm đang hoạt động và chưa bị xóa
        productRepository.findByProductIdAndDeletedAtIsNullAndStatusIn(productId, List.of(STATUS_ACTIVE))
                .orElseThrow(() -> new BusinessException("Không tìm thấy sản phẩm", HttpStatus.NOT_FOUND));

        // 2. Xác định khách hàng hiện tại (nếu đang đăng nhập)
        Long currentCustomerId = findCustomerIdIfPresent(customerEmail);

        // 3. Tải các đánh giá VISIBLE cùng phản hồi (batch query tránh N+1)
        List<Review> visibleReviews = reviewRepository.findVisibleByProductId(productId);
        Map<Long, ReviewReply> replyMap = loadRepliesMap(visibleReviews);
        List<ReviewResponse> items = FeedbackMapper.toResponseList(visibleReviews, replyMap, currentCustomerId, false);

        // 4. Tính điểm trung bình làm tròn 1 chữ số thập phân
        double averageRating = calculateAverageRating(visibleReviews);

        // 5. Kiểm tra quyền đánh giá & lấy đánh giá của chính khách hàng (nếu có)
        boolean hasOrdered = false;
        boolean canReview = false;
        ReviewResponse myReview = null;

        if (currentCustomerId != null) {
            hasOrdered = reviewRepository.hasCustomerDeliveredProduct(
                    currentCustomerId, productId, ShopOrder.Status.DELIVERED
            );

            Optional<Review> ownReviewOpt = reviewRepository
                    .findByCustomerCustomerIdAndProductProductIdAndDeletedAtIsNull(currentCustomerId, productId);

            if (ownReviewOpt.isPresent()) {
                Review ownReview = ownReviewOpt.get();
                ReviewReply ownReply = replyMap.containsKey(ownReview.getReviewId())
                        ? replyMap.get(ownReview.getReviewId())
                        : findReplyForReview(ownReview.getReviewId());
                myReview = FeedbackMapper.toResponse(ownReview, ownReply, currentCustomerId, false);
            } else {
                boolean alreadyReviewedBefore = reviewRepository
                        .existsByCustomerCustomerIdAndProductProductId(currentCustomerId, productId);
                canReview = hasOrdered && !alreadyReviewedBefore;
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

    // UC-14.1: Xem danh sách đánh giá của chính khách hàng
    @Transactional(readOnly = true)
    public List<ReviewResponse> getOwnReviews(String customerEmail) {
        Customer customer = getActiveCustomer(customerEmail);
        List<Review> ownReviews = reviewRepository.findOwnReviews(customer.getCustomerId());
        Map<Long, ReviewReply> replyMap = loadRepliesMap(ownReviews);
        return FeedbackMapper.toResponseList(ownReviews, replyMap, customer.getCustomerId(), false);
    }

    // UC-14.2: Tạo đánh giá mới (BR-24: chỉ đánh giá sau khi DELIVERED, mỗi sản phẩm 1 lần)
    @Transactional
    public ReviewResponse createReview(String customerEmail, CreateReviewRequest request) {
        Customer customer = getActiveCustomer(customerEmail);
        Product product = productRepository.findByProductIdAndDeletedAtIsNull(request.productId())
                .orElseThrow(() -> new BusinessException("Không tìm thấy sản phẩm để đánh giá", HttpStatus.NOT_FOUND));

        // Kiểm tra khách đã nhận thành công sản phẩm này chưa
        boolean hasDeliveredOrder = reviewRepository.hasCustomerDeliveredProduct(
                customer.getCustomerId(), product.getProductId(), ShopOrder.Status.DELIVERED
        );
        if (!hasDeliveredOrder) {
            throw new BusinessException(
                    "Bạn chỉ có thể gửi đánh giá sau khi đơn hàng chứa sản phẩm này đã được giao thành công",
                    HttpStatus.FORBIDDEN
            );
        }

        // Kiểm tra khách đã từng đánh giá sản phẩm này chưa
        boolean alreadyReviewed = reviewRepository.existsByCustomerCustomerIdAndProductProductId(
                customer.getCustomerId(), product.getProductId()
        );
        if (alreadyReviewed) {
            throw new BusinessException(
                    "Bạn đã đánh giá sản phẩm này rồi. Bạn có thể chỉnh sửa đánh giá của mình.",
                    HttpStatus.CONFLICT
            );
        }

        String trimmedContent = requireNonBlankContent(request.content(), "Nội dung đánh giá không được để trống");

        Review review = new Review();
        review.setCustomer(customer);
        review.setProduct(product);
        review.setRating(request.rating().shortValue());
        review.setContent(trimmedContent);
        review.setStatus(STATUS_VISIBLE);

        Review saved = reviewRepository.save(review);
        return FeedbackMapper.toResponse(saved, null, customer.getCustomerId(), false);
    }

    // UC-14.3: Chỉnh sửa đánh giá của chính mình (BR-25 + chặn sửa sau khi cửa hàng đã phản hồi)
    @Transactional
    public ReviewResponse updateOwnReview(String customerEmail, Long reviewId, UpdateReviewRequest request) {
        Customer customer = getActiveCustomer(customerEmail);
        Review review = findReviewOrThrow(reviewId, "Không tìm thấy đánh giá");

        // 1. Chỉ chủ sở hữu mới được chỉnh sửa
        if (!review.getCustomer().getCustomerId().equals(customer.getCustomerId())) {
            throw new BusinessException("Bạn không có quyền chỉnh sửa đánh giá này", HttpStatus.FORBIDDEN);
        }

        // 2. Không cho chỉnh sửa đánh giá đã bị nhân viên ẩn (BR-25)
        if (STATUS_HIDDEN.equalsIgnoreCase(review.getStatus())) {
            throw new BusinessException(
                    "Đánh giá này đã bị ẩn bởi nhân viên nên không thể chỉnh sửa",
                    HttpStatus.BAD_REQUEST
            );
        }

        // 3. Sau khi Admin/Staff đã gửi phản hồi thì khách hàng không được phép bình luận/chỉnh sửa lại
        if (reviewReplyRepository.existsByReviewReviewId(reviewId)) {
            throw new BusinessException(
                    "Đánh giá này đã được cửa hàng phản hồi nên không thể chỉnh sửa lại",
                    HttpStatus.BAD_REQUEST
            );
        }

        String trimmedContent = requireNonBlankContent(request.content(), "Nội dung đánh giá không được để trống");

        review.setRating(request.rating().shortValue());
        review.setContent(trimmedContent);

        Review saved = reviewRepository.save(review);
        return FeedbackMapper.toResponse(saved, null, customer.getCustomerId(), false);
    }

    // ==================== STAFF / ADMIN (UC-24) ====================

    // UC-24.1: Xem và lọc danh sách đánh giá cho Staff/Admin
    @Transactional(readOnly = true)
    public List<ReviewResponse> getAdminReviews(String status, Integer rating, String keyword) {
        String normalizedStatus = parseStatusFilter(status);
        validateRatingFilter(rating);

        String trimmedKeyword = normalizeBlankToNull(keyword);
        String lowerKeyword = trimmedKeyword != null ? trimmedKeyword.toLowerCase(Locale.ROOT) : null;

        List<Review> filtered = reviewRepository.findAllForModeration()
                .stream()
                .filter(review -> matchesAdminFilter(review, normalizedStatus, rating, lowerKeyword))
                .toList();

        Map<Long, ReviewReply> replyMap = loadRepliesMap(filtered);
        return FeedbackMapper.toResponseList(filtered, replyMap, null, true);
    }

    // UC-24.2: Ẩn đánh giá
    @Transactional
    public ReviewResponse hideReview(String actorEmail, Long reviewId) {
        return changeReviewVisibility(actorEmail, reviewId, STATUS_HIDDEN, true);
    }

    // UC-24.2: Khôi phục đánh giá đã ẩn về VISIBLE
    @Transactional
    public ReviewResponse unhideReview(String actorEmail, Long reviewId) {
        return changeReviewVisibility(actorEmail, reviewId, STATUS_VISIBLE, false);
    }

    // UC-24.3: Gửi phản hồi chính thức của cửa hàng (BR-45: tối đa 1 phản hồi/đánh giá)
    @Transactional
    public ReviewResponse replyToReview(String actorEmail, Long reviewId, ReplyReviewRequest request) {
        Staff staff = resolveModeratorStaff(actorEmail);
        Review review = findReviewOrThrow(reviewId, "Không tìm thấy đánh giá để phản hồi");

        if (reviewReplyRepository.existsByReviewReviewId(reviewId)) {
            throw new BusinessException("Đánh giá này đã có phản hồi rồi", HttpStatus.CONFLICT);
        }

        String trimmedContent = requireNonBlankContent(request.content(), "Nội dung phản hồi không được để trống");

        ReviewReply reply = new ReviewReply();
        reply.setReview(review);
        reply.setRepliedBy(staff);
        reply.setContent(trimmedContent);

        ReviewReply savedReply = reviewReplyRepository.save(reply);
        return FeedbackMapper.toResponse(review, savedReply, null, true);
    }

    // ==================== PRIVATE HELPERS ====================

    private ReviewResponse changeReviewVisibility(
            String actorEmail,
            Long reviewId,
            String targetStatus,
            boolean rejectIfAlreadyTarget
    ) {
        Staff moderator = resolveModeratorStaff(actorEmail);
        Review review = findReviewOrThrow(reviewId, "Không tìm thấy đánh giá");

        if (rejectIfAlreadyTarget && targetStatus.equalsIgnoreCase(review.getStatus())) {
            throw new BusinessException("Đánh giá này đã được ẩn trước đó", HttpStatus.CONFLICT);
        }

        review.setStatus(targetStatus);
        review.setModeratedBy(moderator);
        review.setModeratedAt(LocalDateTime.now());

        Review saved = reviewRepository.save(review);
        ReviewReply reply = findReplyForReview(saved.getReviewId());
        return FeedbackMapper.toResponse(saved, reply, null, true);
    }

    private Review findReviewOrThrow(Long reviewId, String notFoundMessage) {
        return reviewRepository.findByReviewIdAndDeletedAtIsNull(reviewId)
                .orElseThrow(() -> new BusinessException(notFoundMessage, HttpStatus.NOT_FOUND));
    }

    private Customer getActiveCustomer(String email) {
        Customer customer = customerRepository.findByEmailIgnoreCaseAndDeletedAtIsNull(email)
                .orElseThrow(() -> new BusinessException("Không tìm thấy tài khoản khách hàng", HttpStatus.NOT_FOUND));
        if (!STATUS_ACTIVE.equals(customer.getStatus())) {
            throw new BusinessException("Tài khoản hiện đang bị khóa hoặc ngừng hoạt động", HttpStatus.FORBIDDEN);
        }
        return customer;
    }

    private Long findCustomerIdIfPresent(String customerEmail) {
        if (customerEmail == null || customerEmail.isBlank()) {
            return null;
        }
        return customerRepository.findByEmailIgnoreCaseAndDeletedAtIsNull(customerEmail)
                .map(Customer::getCustomerId)
                .orElse(null);
    }

    // Xác định nhân viên ghi nhận kiểm duyệt/phản hồi (nếu là Admin thao tác thì gắn Staff đại diện hợp lệ)
    private Staff resolveModeratorStaff(String actorEmail) {
        Optional<Staff> staffOpt = staffRepository.findByEmailIgnoreCaseAndDeletedAtIsNull(actorEmail);
        if (staffOpt.isPresent()) {
            Staff staff = staffOpt.get();
            if (!STATUS_ACTIVE.equals(staff.getStatus())) {
                throw new BusinessException("Tài khoản nhân viên hiện không hoạt động", HttpStatus.FORBIDDEN);
            }
            return staff;
        }

        Optional<Admin> adminOpt = adminRepository.findByEmailIgnoreCaseAndDeletedAtIsNull(actorEmail);
        if (adminOpt.isPresent()) {
            Admin admin = adminOpt.get();
            if (!STATUS_ACTIVE.equals(admin.getStatus())) {
                throw new BusinessException("Tài khoản quản trị viên hiện không hoạt động", HttpStatus.FORBIDDEN);
            }
            return staffRepository.findFirstByDeletedAtIsNullOrderByStaffIdAsc()
                    .orElseThrow(() -> new BusinessException(
                            "Cần có ít nhất một tài khoản nhân viên hoạt động để ghi nhận kiểm duyệt",
                            HttpStatus.BAD_REQUEST
                    ));
        }

        throw new BusinessException("Không tìm thấy tài khoản nhân viên hoặc quản trị viên", HttpStatus.FORBIDDEN);
    }

    // Tải hàng loạt phản hồi bằng 1 câu IN để tránh N+1 query
    private Map<Long, ReviewReply> loadRepliesMap(List<Review> reviews) {
        if (reviews.isEmpty()) {
            return Collections.emptyMap();
        }
        List<Long> reviewIds = reviews.stream().map(Review::getReviewId).toList();
        return reviewReplyRepository.findByReviewIdsWithStaff(reviewIds)
                .stream()
                .collect(Collectors.toMap(
                        reply -> reply.getReview().getReviewId(),
                        Function.identity(),
                        (first, duplicate) -> first
                ));
    }

    private ReviewReply findReplyForReview(Long reviewId) {
        return reviewReplyRepository.findByReviewIdWithStaff(reviewId).orElse(null);
    }

    private double calculateAverageRating(List<Review> visibleReviews) {
        if (visibleReviews.isEmpty()) {
            return 0.0;
        }
        double avg = visibleReviews.stream()
                .mapToInt(review -> review.getRating().intValue())
                .average()
                .orElse(0.0);
        return Math.round(avg * 10.0) / 10.0;
    }

    private String parseStatusFilter(String status) {
        String normalized = normalizeBlankToNull(status);
        if (normalized == null) {
            return null;
        }
        String upper = normalized.toUpperCase(Locale.ROOT);
        if (!STATUS_VISIBLE.equals(upper) && !STATUS_HIDDEN.equals(upper)) {
            throw new BusinessException(
                    "Trạng thái lọc không hợp lệ (chỉ nhận VISIBLE hoặc HIDDEN)",
                    HttpStatus.BAD_REQUEST
            );
        }
        return upper;
    }

    private void validateRatingFilter(Integer rating) {
        if (rating != null && (rating < 1 || rating > 5)) {
            throw new BusinessException("Số sao lọc phải từ 1 đến 5", HttpStatus.BAD_REQUEST);
        }
    }

    private boolean matchesAdminFilter(Review review, String status, Integer rating, String lowerKeyword) {
        if (status != null && !status.equalsIgnoreCase(review.getStatus())) {
            return false;
        }
        if (rating != null && (review.getRating() == null || review.getRating().intValue() != rating)) {
            return false;
        }
        if (lowerKeyword == null) {
            return true;
        }
        String productName = review.getProduct() != null ? review.getProduct().getName() : null;
        String customerName = review.getCustomer() != null ? review.getCustomer().getFullName() : null;
        String customerEmail = review.getCustomer() != null ? review.getCustomer().getEmail() : null;

        return containsIgnoreCase(productName, lowerKeyword)
                || containsIgnoreCase(customerName, lowerKeyword)
                || containsIgnoreCase(customerEmail, lowerKeyword)
                || containsIgnoreCase(review.getContent(), lowerKeyword);
    }

    private String requireNonBlankContent(String rawContent, String errorMessage) {
        String trimmed = rawContent == null ? "" : rawContent.trim();
        if (trimmed.isEmpty()) {
            throw new BusinessException(errorMessage, HttpStatus.BAD_REQUEST);
        }
        return trimmed;
    }

    private String normalizeBlankToNull(String value) {
        if (value == null || value.isBlank()) {
            return null;
        }
        return value.trim();
    }

    private boolean containsIgnoreCase(String source, String lowerKeyword) {
        return source != null && source.toLowerCase(Locale.ROOT).contains(lowerKeyword);
    }
}
