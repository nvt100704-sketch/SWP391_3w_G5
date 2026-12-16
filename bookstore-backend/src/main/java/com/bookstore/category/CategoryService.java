package com.bookstore.category;

import com.bookstore.common.exception.BusinessException;
import com.bookstore.product.ProductRepository;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Optional;

@Service
public class CategoryService {

    private static final int MAX_PAGE_SIZE = 50;

    private final CategoryRepository categoryRepository;
    private final ProductRepository productRepository;

    public CategoryService(CategoryRepository categoryRepository, ProductRepository productRepository) {
        this.categoryRepository = categoryRepository;
        this.productRepository = productRepository;
    }

    @Transactional(readOnly = true)
    public PagedCategoryResponse getCategories(int page, int size) {
        int safePage = Math.max(0, page);
        int safeSize = Math.min(Math.max(1, size), MAX_PAGE_SIZE);
        Pageable pageable = PageRequest.of(
                safePage,
                safeSize,
                Sort.by(Sort.Direction.DESC, "createdAt").and(Sort.by(Sort.Direction.DESC, "categoryId")));

        Page<Category> categoryPage = categoryRepository.findByDeletedAtIsNull(pageable);

        List<CategoryResponse> items = categoryPage.getContent().stream()
                .map(this::toResponse)
                .toList();

        return new PagedCategoryResponse(
                items,
                categoryPage.getNumber(),
                categoryPage.getSize(),
                categoryPage.getTotalElements(),
                categoryPage.getTotalPages());
    }

    @Transactional(readOnly = true)
    public List<CategoryResponse> getActiveCategories() {
        return categoryRepository.findByDeletedAtIsNullAndStatusOrderByNameAsc("ACTIVE").stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional
    public CategoryResponse create(CategoryRequest req) {
        String normalizedName = req.getName().trim();

        Optional<Category> existingOpt = categoryRepository.findByNameIgnoreCase(normalizedName);
        if (existingOpt.isPresent()) {
            Category existing = existingOpt.get();
            if (existing.getDeletedAt() == null) {
                throw new BusinessException("Danh mục '" + normalizedName + "' đã tồn tại.", HttpStatus.CONFLICT);
            }
            existing.setDeletedAt(null);
            existing.setStatus("ACTIVE");
            existing.setDescription(req.getDescription() != null ? req.getDescription().trim() : null);
            return toResponse(categoryRepository.save(existing));
        }

        Category category = new Category();
        category.setName(normalizedName);
        category.setDescription(req.getDescription() != null ? req.getDescription().trim() : null);
        category.setStatus("ACTIVE");

        Category saved = categoryRepository.save(category);
        return toResponse(saved);
    }

    @Transactional
    public CategoryResponse updateCategory(Long id, CategoryRequest request) {
        Category category = categoryRepository.findById(id)
                .filter(c -> c.getDeletedAt() == null)
                .orElseThrow(() -> new BusinessException("Không tìm thấy danh mục.", HttpStatus.NOT_FOUND));

        String normalizedName = request.getName().trim();
        categoryRepository.findByNameIgnoreCase(normalizedName)
                .filter(existing -> !existing.getCategoryId().equals(id))
                .ifPresent(existing -> {
                    throw new BusinessException("Danh mục '" + normalizedName + "' đã tồn tại.", HttpStatus.CONFLICT);
                });

        if (request.getStatus() != null && !request.getStatus().isBlank()) {
            String newStatus = request.getStatus().trim().toUpperCase();
            if (!newStatus.equalsIgnoreCase(category.getStatus())) {
                long productCount = productRepository.countByCategoryCategoryIdAndDeletedAtIsNullAndStatusIn(
                        id,
                        List.of("ACTIVE", "INACTIVE"));
                if (productCount > 0) {
                    throw new BusinessException(
                            "Không thể thay đổi trạng thái vì danh mục vẫn còn " + productCount + " sản phẩm.",
                            HttpStatus.CONFLICT);
                }
                category.setStatus(newStatus);
            }
        }

        category.setName(normalizedName);
        category.setDescription(request.getDescription() != null ? request.getDescription().trim() : null);

        return toResponse(categoryRepository.save(category));
    }

    @Transactional
    public void deleteCategory(Long id) {
        Category category = categoryRepository.findById(id)
                .filter(c -> c.getDeletedAt() == null)
                .orElseThrow(() -> new BusinessException("Không tìm thấy danh mục.", HttpStatus.NOT_FOUND));

        category.setDeletedAt(java.time.LocalDateTime.now());
        category.setStatus("INACTIVE");
        categoryRepository.save(category);
    }

    private CategoryResponse toResponse(Category c) {
        return new CategoryResponse(
                c.getCategoryId(),
                c.getName(),
                c.getDescription(),
                c.getStatus(),
                c.getCreatedAt(),
                c.getUpdatedAt());
    }
}