package com.bookstore.service;

import com.bookstore.dto.response.PagedProductResponse;
import com.bookstore.dto.response.ProductDetailResponse;
import com.bookstore.dto.response.ProductListItemResponse;
import com.bookstore.entity.Book;
import com.bookstore.entity.Inventory;
import com.bookstore.entity.Product;
import com.bookstore.entity.Stationery;
import com.bookstore.exception.BusinessException;
import com.bookstore.repository.BookRepository;
import com.bookstore.repository.CategoryRepository;
import com.bookstore.repository.InventoryRepository;
import com.bookstore.repository.ProductRepository;
import com.bookstore.repository.StationeryRepository;

import jakarta.persistence.criteria.Predicate;
import jakarta.persistence.criteria.Root;
import jakarta.persistence.criteria.Subquery;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

@Service
public class ProductService {

    private static final List<String> VISIBLE_STATUSES = List.of("ACTIVE");
    private static final int MAX_PAGE_SIZE = 48;

    private final ProductRepository productRepository;
    private final CategoryRepository categoryRepository;
    private final InventoryRepository inventoryRepository;
    private final BookRepository bookRepository;
    private final StationeryRepository stationeryRepository;

    public ProductService(
            ProductRepository productRepository,
            CategoryRepository categoryRepository,
            InventoryRepository inventoryRepository,
            BookRepository bookRepository,
            StationeryRepository stationeryRepository
    ) {
        this.productRepository = productRepository;
        this.categoryRepository = categoryRepository;
        this.inventoryRepository = inventoryRepository;
        this.bookRepository = bookRepository;
        this.stationeryRepository = stationeryRepository;
    }

    @Transactional(readOnly = true)
    public PagedProductResponse getProducts(
            int page,
            int size,
            String sort,
            Long categoryId,
            String keyword,
            BigDecimal minPrice,
            BigDecimal maxPrice,
            Boolean inStock
    ) {
        validatePriceRange(minPrice, maxPrice);

        int safePage = Math.max(0, page);
        int safeSize = Math.min(Math.max(1, size), MAX_PAGE_SIZE);
        Pageable pageable = PageRequest.of(safePage, safeSize, resolveSort(sort));
        String trimmedKeyword = StringUtils.hasText(keyword) ? keyword.trim() : null;

        if (categoryId != null) {
            categoryRepository.findByCategoryIdAndDeletedAtIsNullAndStatus(categoryId, "ACTIVE")
                    .orElseThrow(() -> new BusinessException("Danh mục không tồn tại", HttpStatus.NOT_FOUND));
        }

        Specification<Product> spec = buildFilterSpec(categoryId, trimmedKeyword, minPrice, maxPrice, inStock);
        return toPagedResponse(productRepository.findAll(spec, pageable));
    }

    PagedProductResponse toPagedResponse(Page<Product> productPage) {
        List<Product> products = productPage.getContent();
        Map<Long, Integer> availableStock = loadAvailableStock(products);
        List<ProductListItemResponse> items = new ArrayList<>();

        for (Product product : products) {
            int quantity = availableStock.getOrDefault(product.getProductId(), 0);
            ProductListItemResponse item = new ProductListItemResponse(
                    product.getProductId(), product.getName(), product.getProductType(),
                    product.getCategory().getCategoryId(), product.getCategory().getName(),
                    product.getSellingPrice(), product.getImageUrl(), product.getStatus(), quantity
            );
            items.add(item);
        }

        return new PagedProductResponse(
                items,
                productPage.getNumber(),
                productPage.getSize(),
                productPage.getTotalElements(),
                productPage.getTotalPages()
        );
    }

    private Map<Long, Integer> loadAvailableStock(List<Product> products) {
        if (products.isEmpty()) {
            return Map.of();
        }

        List<Long> productIds = new ArrayList<>();
        for (Product product : products) {
            productIds.add(product.getProductId());
        }

        Map<Long, Integer> availableStock = new HashMap<>();
        for (Inventory inventory : inventoryRepository.findByProductIdIn(productIds)) {
            availableStock.put(inventory.getProductId(), inventory.getAvailableQuantity());
        }
        return availableStock;
    }

    @Transactional(readOnly = true)
    public ProductDetailResponse getProductDetail(Long productId) {
        Product product = productRepository
                .findByProductIdAndDeletedAtIsNullAndStatusIn(productId, VISIBLE_STATUSES)
                .orElseThrow(() -> new BusinessException("Không tìm thấy sản phẩm", HttpStatus.NOT_FOUND));

        return toDetailResponse(product);
    }

    ProductDetailResponse toDetailResponse(Product product) {
        Long productId = product.getProductId();
        int availableStock = inventoryRepository.findById(productId)
                .map(Inventory::getAvailableQuantity)
                .orElse(0);

        String authorName = null;
        String publisherName = null;
        String brandName = null;

        if ("BOOK".equalsIgnoreCase(product.getProductType())) {
            Book book = bookRepository.findById(productId).orElse(null);
            if (book != null) {
                authorName = book.getAuthorName();
                publisherName = book.getPublisherName();
            }
        } else if ("STATIONERY".equalsIgnoreCase(product.getProductType())) {
            Stationery stationery = stationeryRepository.findById(productId).orElse(null);
            if (stationery != null) {
                brandName = stationery.getBrandName();
            }
        }

        return new ProductDetailResponse(
                product.getProductId(),
                product.getName(),
                product.getProductType(),
                product.getDescription(),
                product.getStatus(),
                product.getSellingPrice(),
                product.getImageUrl(),
                product.getCategory().getCategoryId(),
                product.getCategory().getName(),
                availableStock,
                authorName,
                publisherName,
                brandName
        );
    }

    private void validatePriceRange(BigDecimal minPrice, BigDecimal maxPrice) {
        if (minPrice != null && minPrice.compareTo(BigDecimal.ZERO) < 0) {
            throw new BusinessException("Khoảng giá không hợp lệ", HttpStatus.BAD_REQUEST);
        }
        if (maxPrice != null && maxPrice.compareTo(BigDecimal.ZERO) < 0) {
            throw new BusinessException("Khoảng giá không hợp lệ", HttpStatus.BAD_REQUEST);
        }
        if (minPrice != null && maxPrice != null && minPrice.compareTo(maxPrice) > 0) {
            throw new BusinessException("Khoảng giá không hợp lệ", HttpStatus.BAD_REQUEST);
        }
    }

    private Specification<Product> buildFilterSpec(
            Long categoryId,
            String trimmedKeyword,
            BigDecimal minPrice,
            BigDecimal maxPrice,
            Boolean inStock
    ) {
        return (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            predicates.add(cb.isNull(root.get("deletedAt")));
            predicates.add(root.get("status").in(VISIBLE_STATUSES));

            if (categoryId != null) {
                predicates.add(cb.equal(root.get("category").get("categoryId"), categoryId));
            }
            if (minPrice != null) {
                predicates.add(cb.greaterThanOrEqualTo(root.get("sellingPrice"), minPrice));
            }
            if (maxPrice != null) {
                predicates.add(cb.lessThanOrEqualTo(root.get("sellingPrice"), maxPrice));
            }
            if (Boolean.TRUE.equals(inStock)) {
                predicates.add(cb.equal(root.get("status"), "ACTIVE"));
                Subquery<Long> stockSubquery = query.subquery(Long.class);
                Root<Inventory> invRoot = stockSubquery.from(Inventory.class);
                stockSubquery.select(invRoot.get("productId"));
                stockSubquery.where(cb.greaterThan(
                        cb.diff(invRoot.get("onHandQuantity"), invRoot.get("reservedQuantity")),
                        0
                ));
                predicates.add(root.get("productId").in(stockSubquery));
            }
            if (trimmedKeyword != null) {
                String pattern = "%" + trimmedKeyword.toLowerCase(Locale.ROOT) + "%";

                Subquery<Long> bookSubquery = query.subquery(Long.class);
                Root<Book> bookRoot = bookSubquery.from(Book.class);
                bookSubquery.select(bookRoot.get("productId"));
                bookSubquery.where(cb.like(cb.lower(cb.coalesce(bookRoot.get("authorName"), "")), pattern));

                Subquery<Long> stationerySubquery = query.subquery(Long.class);
                Root<Stationery> stationeryRoot = stationerySubquery.from(Stationery.class);
                stationerySubquery.select(stationeryRoot.get("productId"));
                stationerySubquery.where(cb.like(cb.lower(cb.coalesce(stationeryRoot.get("brandName"), "")), pattern));

                predicates.add(cb.or(
                        cb.like(cb.lower(root.get("name")), pattern),
                        root.get("productId").in(bookSubquery),
                        root.get("productId").in(stationerySubquery)
                ));
            }

            return cb.and(predicates.toArray(new Predicate[0]));
        };
    }

    private Sort resolveSort(String sort) {
        if ("price_asc".equalsIgnoreCase(sort)) {
            return Sort.by(Sort.Direction.ASC, "sellingPrice").and(Sort.by(Sort.Direction.DESC, "productId"));
        }
        if ("price_desc".equalsIgnoreCase(sort)) {
            return Sort.by(Sort.Direction.DESC, "sellingPrice").and(Sort.by(Sort.Direction.DESC, "productId"));
        }
        if ("name_asc".equalsIgnoreCase(sort)) {
            return Sort.by(Sort.Direction.ASC, "name").and(Sort.by(Sort.Direction.DESC, "productId"));
        }
        return Sort.by(Sort.Direction.DESC, "createdAt").and(Sort.by(Sort.Direction.DESC, "productId"));
    }
}
