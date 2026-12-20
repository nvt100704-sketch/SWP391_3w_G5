package com.bookstore.category;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface CategoryRepository extends JpaRepository<Category, Long> {

    Optional<Category> findByNameIgnoreCaseAndDeletedAtIsNull(String name);

    boolean existsByNameIgnoreCaseAndDeletedAtIsNull(String name);

    List<Category> findByDeletedAtIsNullAndStatusOrderByNameAsc(String status);

    Optional<Category> findByCategoryIdAndDeletedAtIsNullAndStatus(Long categoryId, String status);

    Page<Category> findByDeletedAtIsNull(Pageable pageable);
    
    boolean existsByNameIgnoreCaseAndCategoryIdNot(String name, Long id);

    boolean existsByNameIgnoreCaseAndCategoryIdNotAndDeletedAtIsNull(String name, Long categoryId);

    Optional<Category> findByNameIgnoreCase(String name);
}