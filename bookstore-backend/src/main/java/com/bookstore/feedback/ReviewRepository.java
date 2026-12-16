package com.bookstore.feedback;

import com.bookstore.order.ShopOrder;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface ReviewRepository extends JpaRepository<Review, Long> {

    @Query("""
            SELECT r FROM Review r
            JOIN FETCH r.customer
            JOIN FETCH r.product
            WHERE r.product.productId = :productId
              AND r.deletedAt IS NULL
              AND r.status = 'VISIBLE'
            ORDER BY r.createdAt DESC, r.reviewId DESC
            """)
    List<Review> findVisibleByProductId(@Param("productId") Long productId);

    // UC-14.1: View Own Feedback
    @Query("""
            SELECT r FROM Review r
            JOIN FETCH r.customer
            JOIN FETCH r.product
            WHERE r.customer.customerId = :customerId
              AND r.deletedAt IS NULL
            ORDER BY r.createdAt DESC, r.reviewId DESC
            """)
    List<Review> findOwnReviews(@Param("customerId") Long customerId);

    @EntityGraph(attributePaths = {"customer", "product"})
    Optional<Review> findByCustomerCustomerIdAndProductProductIdAndDeletedAtIsNull(
            Long customerId,
            Long productId
    );

    boolean existsByCustomerCustomerIdAndProductProductId(Long customerId, Long productId);

    @EntityGraph(attributePaths = {"customer", "product", "moderatedBy"})
    Optional<Review> findByReviewIdAndDeletedAtIsNull(Long reviewId);

    // UC-24.1: View Feedback (Admin / Staff)
    @Query("""
            SELECT r FROM Review r
            JOIN FETCH r.customer
            JOIN FETCH r.product
            LEFT JOIN FETCH r.moderatedBy
            WHERE r.deletedAt IS NULL
            ORDER BY r.createdAt DESC, r.reviewId DESC
            """)
    List<Review> findAllForModeration();

    // UC-14.2: Check whether customer has placed a non-canceled/non-expired order containing this product
    @Query("""
            SELECT CASE WHEN COUNT(oi) > 0 THEN true ELSE false END
            FROM OrderItem oi
            WHERE oi.order.customer.customerId = :customerId
              AND oi.product.productId = :productId
              AND oi.order.status NOT IN :excludedStatuses
            """)
    boolean hasCustomerOrderedProduct(
            @Param("customerId") Long customerId,
            @Param("productId") Long productId,
            @Param("excludedStatuses") Collection<ShopOrder.Status> excludedStatuses
    );
}
