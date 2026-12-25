package com.bookstore.service;

import com.bookstore.dto.request.CategoryRequest;
import com.bookstore.dto.response.CategoryResponse;
import com.bookstore.dto.response.PagedCategoryResponse;
import com.bookstore.entity.Category;
import com.bookstore.exception.BusinessException;
import com.bookstore.repository.CategoryRepository;
import com.bookstore.repository.ProductRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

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

        Sort newestFirst = Sort.by(Sort.Direction.DESC, "createdAt", "categoryId");
        Pageable pageable = PageRequest.of(safePage, safeSize, newestFirst);

        String cleanKeyword = (keyword == null) ? "" : keyword.trim().toLowerCase();
        String cleanStatus = (status == null) ? "" : status.trim().toUpperCase();

        Page<Category> result = categoryRepository.searchCategories(cleanKeyword, cleanStatus, pageable);

        List<CategoryResponse> items = new ArrayList<>();
        for (Category c : result.getContent()) {
            items.add(toResponse(c));
        }

        return new PagedCategoryResponse(
                items,
                result.getNumber(),
                result.getSize(),
                result.getTotalElements(),
                result.getTotalPages()
        );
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
        String name = req.getName().trim();
        String description = (req.getDescription() != null) ? req.getDescription().trim() : null;

        Category existing = categoryRepository.findByNameIgnoreCase(name).orElse(null);

        if (existing != null) {
            if (existing.getDeletedAt() == null) {
                throw new BusinessException("Danh mục '" + name + "' đã tồn tại.", HttpStatus.CONFLICT);
            }

            existing.setDeletedAt(null);
            existing.setName(name);
            existing.setDescription(description);
            existing.setStatus("ACTIVE");

            Category restored = categoryRepository.save(existing);
            return toResponse(restored);
        }

        Category category = new Category();
        category.setName(name);
        category.setDescription(description);
        category.setStatus("ACTIVE");

        Category saved = categoryRepository.save(category);
        return toResponse(saved);
    }

    @Transactional
    public CategoryResponse updateCategory(Long id, CategoryRequest req) {
        Category category = getCategoryOrThrow(id);
        String name = req.getName().trim();

        if (categoryRepository.existsByNameIgnoreCaseAndCategoryIdNot(name, id)) {
            throw new BusinessException("Danh mục '" + name + "' đã tồn tại.", HttpStatus.CONFLICT);
        }

        if (req.getStatus() != null && !req.getStatus().isBlank()) {
            String newStatus = req.getStatus().trim().toUpperCase();
            if (!newStatus.equals("ACTIVE") && !newStatus.equals("INACTIVE")) {
                throw new BusinessException("Trạng thái danh mục không hợp lệ.", HttpStatus.BAD_REQUEST);
            }
            if (newStatus.equals("INACTIVE") && "ACTIVE".equalsIgnoreCase(category.getStatus())) {
                checkNoProductsInCategory(id, "Không thể ngừng hoạt động danh mục vì vẫn còn sản phẩm thuộc danh mục này.");
            }
            category.setStatus(newStatus);
        }

        category.setName(name);
        category.setDescription(req.getDescription() != null ? req.getDescription().trim() : null);

        Category updated = categoryRepository.save(category);
        return toResponse(updated);
    }

    @Transactional
    public CategoryResponse toggleStatus(Long id) {
        Category category = getCategoryOrThrow(id);

        String nextStatus = "ACTIVE".equalsIgnoreCase(category.getStatus()) ? "INACTIVE" : "ACTIVE";
        if (nextStatus.equals("INACTIVE")) {
            checkNoProductsInCategory(id, "Không thể ngừng hoạt động danh mục vì vẫn còn sản phẩm thuộc danh mục này.");
        }

        category.setStatus(nextStatus);
        Category saved = categoryRepository.save(category);
        return toResponse(saved);
    }

    @Transactional
    public void deleteCategory(Long id) {
        Category category = getCategoryOrThrow(id);
        checkNoProductsInCategory(id, "Không thể xóa danh mục vì vẫn còn sản phẩm thuộc danh mục này.");

        category.setDeletedAt(LocalDateTime.now());
        category.setStatus("INACTIVE");

        categoryRepository.save(category);
    }

    private Category getCategoryOrThrow(Long id) {
        Category category = categoryRepository.findById(id).orElse(null);
        if (category == null || category.getDeletedAt() != null) {
            throw new BusinessException("Không tìm thấy danh mục.", HttpStatus.NOT_FOUND);
        }
        return category;
    }

    private void checkNoProductsInCategory(Long categoryId, String errorMessage) {
        long productCount = productRepository.countByCategoryCategoryIdAndDeletedAtIsNullAndStatusIn(
                categoryId, List.of("ACTIVE", "INACTIVE")
        );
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
                c.getUpdatedAt()
        );
    }
}