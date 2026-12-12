package com.bookstore.category;

import com.bookstore.product.ProductRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class CategoryService {

    private static final List<String> VISIBLE_PRODUCT_STATUSES = List.of("ACTIVE", "OUT_OF_STOCK");

    private final CategoryRepository categoryRepository;
    private final ProductRepository productRepository;

    public CategoryService(CategoryRepository categoryRepository, ProductRepository productRepository) {
        this.categoryRepository = categoryRepository;
        this.productRepository = productRepository;
    }

    @Transactional(readOnly = true)
    public List<CategoryResponse> getActiveCategories() {
        return categoryRepository.findByDeletedAtIsNullAndStatusOrderByNameAsc("ACTIVE")
                .stream()
                .map(c -> new CategoryResponse(
                        c.getCategoryId(),
                        c.getName(),
                        c.getDescription(),
                        productRepository.countByCategoryCategoryIdAndDeletedAtIsNullAndStatusIn(
                                c.getCategoryId(),
                                VISIBLE_PRODUCT_STATUSES
                        )
                ))
                .toList();
    }
}
