package com.bookstore.repository;
import com.bookstore.entity.Category;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface CategoryRepository extends JpaRepository<Category, Long> {

    Optional<Category> findByNameIgnoreCaseAndDeletedAtIsNull(String name);

    boolean existsByNameIgnoreCaseAndDeletedAtIsNull(String name);

    List<Category> findByDeletedAtIsNullAndStatusOrderByNameAsc(String status);

    Optional<Category> findByCategoryIdAndDeletedAtIsNullAndStatus(Long categoryId, String status);

    Page<Category> findByDeletedAtIsNull(Pageable pageable);

    @Query("""
            select c from Category c
            where c.deletedAt is null
              and (:status = '' or upper(c.status) = :status)
              and (:keyword = ''
                   or locate(:keyword, lower(c.name)) > 0
                   or locate(:keyword, lower(coalesce(c.description, ''))) > 0)
            """)
    Page<Category> searchCategories(
            @Param("keyword") String keyword,
            @Param("status") String status,
            Pageable pageable);
    
    boolean existsByNameIgnoreCaseAndCategoryIdNot(String name, Long id);

    boolean existsByNameIgnoreCaseAndCategoryIdNotAndDeletedAtIsNull(String name, Long categoryId);

    Optional<Category> findByNameIgnoreCase(String name);
}