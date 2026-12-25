package com.bookstore.service;
import com.bookstore.dto.request.CategoryRequest;
import com.bookstore.dto.response.CategoryResponse;
import com.bookstore.dto.response.PagedCategoryResponse;
import com.bookstore.entity.Category;
import com.bookstore.repository.CategoryRepository;

import com.bookstore.exception.BusinessException;
import com.bookstore.repository.ProductRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Locale;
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
        return getCategories(page, size, null, null);
    }

    @Transactional(readOnly = true)
    public PagedCategoryResponse getCategories(int page, int size, String keyword, String status) {
        int safePage = Math.max(0, page);
        int safeSize = Math.min(Math.max(1, size), MAX_PAGE_SIZE);
        Pageable pageable = PageRequest.of(
                safePage,
                safeSize,
                Sort.by(Sort.Direction.DESC, "createdAt").and(Sort.by(Sort.Direction.DESC, "categoryId")));

        String normalizedKeyword = keyword == null ? "" : keyword.trim().toLowerCase(Locale.ROOT);
        String normalizedStatus = status == null ? "" : status.trim().toUpperCase(Locale.ROOT);

        Page<Category> categoryPage = (normalizedKeyword.isEmpty() && normalizedStatus.isEmpty())
                ? categoryRepository.findByDeletedAtIsNull(pageable)
                : categoryRepository.searchCategories(normalizedKeyword, normalizedStatus, pageable);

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
        
        List<Long> allowedCategoryIds = List.of();
        return categoryRepository.findByDeletedAtIsNullAndStatusOrderByNameAsc("ACTIVE").stream()
                .filter(c -> allowedCategoryIds.isEmpty() || allowedCategoryIds.contains(c.getCategoryId()))
                .map(this::toResponse)
                .toList();
    }

    @Transactional
    public CategoryResponse create(CategoryRequest req) {
        String normalizedName = req.getName().trim();

        if (categoryRepository.findByNameIgnoreCaseAndDeletedAtIsNull(normalizedName).isPresent()) {
            throw new BusinessException("Danh mục '" + normalizedName + "' đã tồn tại.", HttpStatus.CONFLICT);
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

        String trimmedName = request.getName().trim();
        if (categoryRepository.existsByNameIgnoreCaseAndCategoryIdNotAndDeletedAtIsNull(trimmedName, id)) {
            throw new BusinessException("Danh mục '" + trimmedName + "' đã tồn tại.", HttpStatus.CONFLICT);
        }

        if (request.getStatus() != null && !request.getStatus().isBlank()) {
            String normalizedStatus = request.getStatus().trim().toUpperCase();
            if (!"ACTIVE".equals(normalizedStatus) && !"INACTIVE".equals(normalizedStatus)) {
                throw new BusinessException("Trạng thái danh mục không hợp lệ.", HttpStatus.BAD_REQUEST);
            }
            if ("INACTIVE".equals(normalizedStatus) && "ACTIVE".equalsIgnoreCase(category.getStatus())) {
                ensureNoProductsInCategory(id, "Không thể ngừng hoạt động danh mục vì vẫn còn sản phẩm thuộc danh mục này.");
            }
            category.setStatus(normalizedStatus);
        }

        category.setName(trimmedName);
        category.setDescription(request.getDescription() != null ? request.getDescription().trim() : null);

        Category updated = categoryRepository.save(category);
        return toResponse(updated);
    }

    @Transactional
    public CategoryResponse toggleStatus(Long id) {
        Category category = categoryRepository.findById(id)
                .filter(c -> c.getDeletedAt() == null)
                .orElseThrow(() -> new BusinessException("Không tìm thấy danh mục.", HttpStatus.NOT_FOUND));

        String nextStatus = "ACTIVE".equalsIgnoreCase(category.getStatus()) ? "INACTIVE" : "ACTIVE";
        if ("INACTIVE".equals(nextStatus)) {
            ensureNoProductsInCategory(id, "Không thể ngừng hoạt động danh mục vì vẫn còn sản phẩm thuộc danh mục này.");
        }

        category.setStatus(nextStatus);
        Category saved = categoryRepository.save(category);
        return toResponse(saved);
    }

    @Transactional
    public void deleteCategory(Long id) {
        Category category = categoryRepository.findById(id)
                .filter(c -> c.getDeletedAt() == null)
                .orElseThrow(() -> new BusinessException("Không tìm thấy danh mục.", HttpStatus.NOT_FOUND));

        ensureNoProductsInCategory(id, "Không thể xóa danh mục vì vẫn còn sản phẩm thuộc danh mục này.");

        categoryRepository.delete(category);
    }
    
    private void ensureNoProductsInCategory(Long categoryId, String errorMessage) {
        long productCount = productRepository.countByCategoryCategoryIdAndDeletedAtIsNullAndStatusIn(
                categoryId,
                List.of("ACTIVE", "INACTIVE"));
        if (productCount > 0) {
            throw new BusinessException(errorMessage, HttpStatus.CONFLICT);
        }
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