package com.bookstore.repository;
import com.bookstore.dto.response.ProductCategoryOption;
import com.bookstore.entity.Product;

import jakarta.persistence.LockModeType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface ProductRepository extends JpaRepository<Product, Long>, JpaSpecificationExecutor<Product> {

        @Override
        @EntityGraph(attributePaths = { "category" })
        Page<Product> findAll(Specification<Product> spec, Pageable pageable);

        long countByCategoryCategoryIdAndDeletedAtIsNullAndStatusIn(
                        Long categoryId,
                        Collection<String> statuses);

        @EntityGraph(attributePaths = { "category" })
        Optional<Product> findByProductIdAndDeletedAtIsNullAndStatusIn(
                        Long productId,
                        Collection<String> statuses);

        Optional<Product> findByNameIgnoreCaseAndDeletedAtIsNull(String name);

        @EntityGraph(attributePaths = { "category" })
        Optional<Product> findByProductIdAndDeletedAtIsNull(Long productId);

        @Lock(LockModeType.PESSIMISTIC_WRITE)
        @Query("select p from Product p where p.productId = :id and p.deletedAt is null")
        Optional<Product> findForUpdate(@Param("id") Long productId);

        @EntityGraph(attributePaths = { "category" })
        @Query("""
                        select p from Product p where p.deletedAt is null
                            and (:categoryId is null or p.category.categoryId = :categoryId)
                            and (locate(lower(:keyword), lower(p.name)) > 0 or cast(p.productId as string) = :keyword)
                            and (:status = '' or p.status = :status)
                        """)
        Page<Product> searchManagedProducts(
                        @Param("keyword") String keyword,
                        @Param("status") String status,
                        @Param("categoryId") Long categoryId,
                        Pageable pageable);
    default Page<Product> searchManagedProducts(String keyword, String status, Pageable pageable) {
        return searchManagedProducts(keyword, status, null, pageable);
    }

    @Query("""
            select new com.bookstore.dto.response.ProductCategoryOption(c.categoryId, c.name)
            from Category c
            where c.deletedAt is null
                or exists (select 1 from Product p where p.category = c and p.deletedAt is null)
            order by c.name, c.categoryId
            """)
    List<ProductCategoryOption> findManagedProductCategories();
}
