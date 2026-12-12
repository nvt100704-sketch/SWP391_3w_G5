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

    Optional<Product> findByNameIgnoreCaseAndDeletedAtIsNull(String name);
}
