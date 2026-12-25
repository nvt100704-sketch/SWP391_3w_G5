package com.bookstore.controller;

import com.bookstore.dto.request.ChangeProductStatusRequest;
import com.bookstore.dto.request.SaveProductRequest;
import com.bookstore.dto.response.PagedProductResponse;
import com.bookstore.dto.response.ProductCategoryOption;
import com.bookstore.dto.response.ProductDetailResponse;
import com.bookstore.service.ProductManagementService;

import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.security.Principal;
import java.util.List;

@RestController
@RequestMapping("/api")
public class ProductManagementController {

    private final ProductManagementService productManagementService;

    public ProductManagementController(ProductManagementService productManagementService) {
        this.productManagementService = productManagementService;
    }

    @GetMapping({"/staff/products", "/admin/products"})
    public PagedProductResponse getProducts(
            @RequestParam(defaultValue = "") String keyword,
            @RequestParam(defaultValue = "") String status,
            @RequestParam(required = false) Long categoryId,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "12") int size) {
        return productManagementService.getProducts(keyword, status, categoryId, page, size);
    }

    @GetMapping({"/staff/products/categories", "/admin/products/categories"})
    public List<ProductCategoryOption> getProductCategories() {
        return productManagementService.getProductCategories();
    }

    @GetMapping("/staff/products/{id}")
    public ProductDetailResponse getProduct(@PathVariable Long id) {
        return productManagementService.getProduct(id);
    }

    @PutMapping("/staff/products/{id}")
    public ProductDetailResponse update(
            @PathVariable Long id, @Valid @RequestBody SaveProductRequest request) {
        return productManagementService.update(id, request);
    }

    @PatchMapping("/staff/products/{id}/status")
    public ProductDetailResponse changeStatus(
            @PathVariable Long id, @Valid @RequestBody ChangeProductStatusRequest request) {
        return productManagementService.changeStatus(id, request);
    }

    @PostMapping("/admin/products")
    @ResponseStatus(HttpStatus.CREATED)
    public ProductDetailResponse create(@Valid @RequestBody SaveProductRequest request, Principal principal) {
        return productManagementService.create(request, principal.getName());
    }
}
