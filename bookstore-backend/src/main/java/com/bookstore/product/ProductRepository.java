package com.bookstore.product;

import jakarta.persistence.LockModeType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.Optional;

public interface ProductRepository extends JpaRepository<Product, Long> {

    @EntityGraph(attributePaths = {"category"})
    Page<Product> findByDeletedAtIsNullAndStatusIn(Collection<String> statuses, Pageable pageable);

    @EntityGraph(attributePaths = {"category"})
    Page<Product> findByCategoryCategoryIdAndDeletedAtIsNullAndStatusIn(
            Long categoryId,
            Collection<String> statuses,
            Pageable pageable
    );

    @EntityGraph(attributePaths = {"category"})
    @Query("""
            SELECT p FROM Product p
            LEFT JOIN Book b ON b.productId = p.productId
            LEFT JOIN Stationery s ON s.productId = p.productId
            WHERE p.deletedAt IS NULL
              AND p.status IN :statuses
              AND (LOWER(p.name) LIKE :pattern
                   OR LOWER(COALESCE(b.authorName, '')) LIKE :pattern
                   OR LOWER(COALESCE(s.brandName, '')) LIKE :pattern)
            """)
    Page<Product> searchVisibleProducts(
            @Param("statuses") Collection<String> statuses,
            @Param("pattern") String pattern,
            Pageable pageable
    );

    @EntityGraph(attributePaths = {"category"})
    @Query("""
            SELECT p FROM Product p
            LEFT JOIN Book b ON b.productId = p.productId
            LEFT JOIN Stationery s ON s.productId = p.productId
            WHERE p.deletedAt IS NULL
              AND p.status IN :statuses
              AND p.category.categoryId = :categoryId
              AND (LOWER(p.name) LIKE :pattern
                   OR LOWER(COALESCE(b.authorName, '')) LIKE :pattern
                   OR LOWER(COALESCE(s.brandName, '')) LIKE :pattern)
            """)
    Page<Product> searchVisibleProductsByCategory(
            @Param("statuses") Collection<String> statuses,
            @Param("categoryId") Long categoryId,
            @Param("pattern") String pattern,
            Pageable pageable
    );

    long countByCategoryCategoryIdAndDeletedAtIsNullAndStatusIn(
            Long categoryId,
            Collection<String> statuses
    );

    @EntityGraph(attributePaths = {"category"})
    Optional<Product> findByProductIdAndDeletedAtIsNullAndStatusIn(
            Long productId,
            Collection<String> statuses
    );

    Optional<Product> findByNameIgnoreCaseAndDeletedAtIsNull(String name);

    @EntityGraph(attributePaths = {"category"})
    Optional<Product> findByProductIdAndDeletedAtIsNull(Long productId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select p from Product p where p.productId = :id and p.deletedAt is null")
    Optional<Product> findForUpdate(@Param("id") Long productId);

    @EntityGraph(attributePaths = {"category"})
    @Query("""
            select p from Product p where p.deletedAt is null
                and (locate(lower(:keyword), lower(p.name)) > 0 or cast(p.productId as string) = :keyword)
                and (:status = '' or p.status = :status)
            """)
    Page<Product> searchManagedProducts(@Param("keyword") String keyword, @Param("status") String status, Pageable pageable);
}
