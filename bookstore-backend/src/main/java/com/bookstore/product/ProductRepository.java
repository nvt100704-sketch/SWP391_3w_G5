package com.bookstore.product;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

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
}
