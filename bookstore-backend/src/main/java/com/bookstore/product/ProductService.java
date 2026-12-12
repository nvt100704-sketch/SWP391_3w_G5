package com.bookstore.product;

import com.bookstore.category.CategoryRepository;
import com.bookstore.common.exception.BusinessException;
import com.bookstore.inventory.Inventory;
import com.bookstore.inventory.InventoryRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Service
public class ProductService {

    private static final List<String> VISIBLE_STATUSES = List.of("ACTIVE", "OUT_OF_STOCK");
    private static final int MAX_PAGE_SIZE = 48;

    private final ProductRepository productRepository;
    private final CategoryRepository categoryRepository;
    private final InventoryRepository inventoryRepository;

    public ProductService(
            ProductRepository productRepository,
            CategoryRepository categoryRepository,
            InventoryRepository inventoryRepository
    ) {
        this.productRepository = productRepository;
        this.categoryRepository = categoryRepository;
        this.inventoryRepository = inventoryRepository;
    }

    @Transactional(readOnly = true)
    public PagedProductResponse getProducts(int page, int size, String sort, Long categoryId) {
        int safePage = Math.max(0, page);
        int safeSize = Math.min(Math.max(1, size), MAX_PAGE_SIZE);
        Pageable pageable = PageRequest.of(safePage, safeSize, resolveSort(sort));

        Page<Product> productPage;
        if (categoryId != null) {
            categoryRepository.findByCategoryIdAndDeletedAtIsNullAndStatus(categoryId, "ACTIVE")
                    .orElseThrow(() -> new BusinessException("Danh mục không tồn tại", HttpStatus.NOT_FOUND));
            productPage = productRepository.findByCategoryCategoryIdAndDeletedAtIsNullAndStatusIn(
                    categoryId,
                    VISIBLE_STATUSES,
                    pageable
            );
        } else {
            productPage = productRepository.findByDeletedAtIsNullAndStatusIn(VISIBLE_STATUSES, pageable);
        }

        List<Long> productIds = productPage.getContent().stream()
                .map(Product::getProductId)
                .toList();

        Map<Long, Integer> stockMap = productIds.isEmpty()
                ? Map.of()
                : inventoryRepository.findByProductIdIn(productIds).stream()
                        .collect(Collectors.toMap(Inventory::getProductId, Inventory::getAvailableQuantity));

        List<ProductListItemResponse> items = productPage.getContent().stream()
                .map(p -> new ProductListItemResponse(
                        p.getProductId(),
                        p.getName(),
                        p.getProductType(),
                        p.getCategory().getCategoryId(),
                        p.getCategory().getName(),
                        p.getSellingPrice(),
                        p.getImageUrl(),
                        p.getStatus(),
                        stockMap.getOrDefault(p.getProductId(), 0)
                ))
                .toList();

        return new PagedProductResponse(
                items,
                productPage.getNumber(),
                productPage.getSize(),
                productPage.getTotalElements(),
                productPage.getTotalPages()
        );
    }

    private Sort resolveSort(String sort) {
        if ("price_asc".equalsIgnoreCase(sort)) {
            return Sort.by(Sort.Direction.ASC, "sellingPrice").and(Sort.by(Sort.Direction.DESC, "productId"));
        }
        if ("price_desc".equalsIgnoreCase(sort)) {
            return Sort.by(Sort.Direction.DESC, "sellingPrice").and(Sort.by(Sort.Direction.DESC, "productId"));
        }
        return Sort.by(Sort.Direction.DESC, "createdAt").and(Sort.by(Sort.Direction.DESC, "productId"));
    }
}
