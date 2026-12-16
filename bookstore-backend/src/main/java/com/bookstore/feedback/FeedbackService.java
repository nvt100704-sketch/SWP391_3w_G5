package com.bookstore.feedback;

import com.bookstore.common.exception.BusinessException;
import com.bookstore.customer.Customer;
import com.bookstore.customer.CustomerRepository;
import com.bookstore.order.ShopOrder;
import com.bookstore.product.Product;
import com.bookstore.product.ProductRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Optional;

@Service
public class FeedbackService {

    private static final String STATUS_VISIBLE = "VISIBLE";
    private static final String STATUS_HIDDEN = "HIDDEN";

    // Currently allows any customer who has placed an order (excluding CANCELED & PAYMENT_EXPIRED)
    // to submit feedback while the Staff delivery workflow (DELIVERED) is still in progress.
    private static final List<ShopOrder.Status> EXCLUDED_ORDER_STATUSES = List.of(
            ShopOrder.Status.CANCELED,
            ShopOrder.Status.PAYMENT_EXPIRED
    );

    private final ReviewRepository reviewRepository;
    private final CustomerRepository customerRepository;
    private final ProductRepository productRepository;

    public FeedbackService(
            ReviewRepository reviewRepository,
            CustomerRepository customerRepository,
            ProductRepository productRepository
    ) {
        this.reviewRepository = reviewRepository;
        this.customerRepository = customerRepository;
        this.productRepository = productRepository;
    }

    // Public product reviews + customer eligibility (for ProductDetailPage)
    @Transactional(readOnly = true)
    public ProductReviewsResponse getProductReviews(Long productId, String customerEmail) {
        productRepository.findByProductIdAndDeletedAtIsNull(productId)
                .orElseThrow(() -> new BusinessException("Không tìm thấy sản phẩm", HttpStatus.NOT_FOUND));

        Long currentCustomerId = null;
        if (customerEmail != null && !customerEmail.isBlank()) {
            currentCustomerId = customerRepository.findByEmailIgnoreCaseAndDeletedAtIsNull(customerEmail)
                    .map(Customer::getCustomerId)
                    .orElse(null);
        }

        List<Review> visibleReviews = reviewRepository.findVisibleByProductId(productId);
        Long finalCustomerId = currentCustomerId;
        List<ReviewResponse> items = visibleReviews.stream()
                .map(r -> toResponse(r, finalCustomerId))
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
            hasOrdered = reviewRepository.hasCustomerOrderedProduct(
                    currentCustomerId, productId, EXCLUDED_ORDER_STATUSES
            );
            Optional<Review> existing = reviewRepository
                    .findByCustomerCustomerIdAndProductProductIdAndDeletedAtIsNull(currentCustomerId, productId);
            if (existing.isPresent()) {
                myReview = toResponse(existing.get(), currentCustomerId);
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
        return reviewRepository.findOwnReviews(customer.getCustomerId())
                .stream()
                .map(r -> toResponse(r, customer.getCustomerId()))
                .toList();
    }

    // UC-14.2: Create Feedback
    @Transactional
    public ReviewResponse createReview(String customerEmail, CreateReviewRequest request) {
        Customer customer = getActiveCustomer(customerEmail);
        Product product = productRepository.findByProductIdAndDeletedAtIsNull(request.productId())
                .orElseThrow(() -> new BusinessException("Không tìm thấy sản phẩm để đánh giá", HttpStatus.NOT_FOUND));

        boolean hasOrdered = reviewRepository.hasCustomerOrderedProduct(
                customer.getCustomerId(), product.getProductId(), EXCLUDED_ORDER_STATUSES
        );
        if (!hasOrdered) {
            throw new BusinessException(
                    "Bạn cần đặt mua sản phẩm này trước khi gửi đánh giá",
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
        return toResponse(saved, customer.getCustomerId());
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
        return toResponse(saved, customer.getCustomerId());
    }

    private Customer getActiveCustomer(String email) {
        return customerRepository.findByEmailIgnoreCaseAndDeletedAtIsNull(email)
                .orElseThrow(() -> new BusinessException("Không tìm thấy tài khoản khách hàng", HttpStatus.NOT_FOUND));
    }

    private ReviewResponse toResponse(Review review, Long currentCustomerId) {
        Customer c = review.getCustomer();
        Product p = review.getProduct();
        boolean isOwn = currentCustomerId != null && c != null && currentCustomerId.equals(c.getCustomerId());
        return new ReviewResponse(
                review.getReviewId(),
                p != null ? p.getProductId() : null,
                p != null ? p.getName() : null,
                p != null ? p.getImageUrl() : null,
                c != null ? c.getCustomerId() : null,
                c != null ? (c.getFullName() != null && !c.getFullName().isBlank() ? c.getFullName() : c.getEmail()) : null,
                review.getRating() != null ? review.getRating().intValue() : 0,
                review.getContent(),
                review.getStatus(),
                review.getCreatedAt(),
                isOwn
        );
    }
}
