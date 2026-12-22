package com.bookstore.controller;
import com.bookstore.dto.request.ChangeProductStatusRequest;
import com.bookstore.dto.request.SaveProductRequest;
import com.bookstore.dto.response.PagedProductResponse;
import com.bookstore.dto.response.ProductCategoryOption;
import com.bookstore.dto.response.ProductDetailResponse;
import com.bookstore.service.ProductManagementService;

import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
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

    @GetMapping({ "/staff/products", "/admin/products" })
    public ResponseEntity<PagedProductResponse> getProducts(
            @RequestParam(defaultValue = "") String keyword,
            @RequestParam(defaultValue = "") String status,
            @RequestParam(required = false) Long categoryId,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "12") int size) {
        return ResponseEntity.ok(productManagementService.getProducts(keyword, status, categoryId, page, size));
    }

    @GetMapping({"/staff/products/categories", "/admin/products/categories"})
    public ResponseEntity<List<ProductCategoryOption>> getProductCategories() {
        return ResponseEntity.ok(productManagementService.getProductCategories());
    }

    @GetMapping("/staff/products/{id}")
    public ResponseEntity<ProductDetailResponse> getProduct(@PathVariable Long id) {
        return ResponseEntity.ok(productManagementService.getProduct(id));
    }

    @PutMapping("/staff/products/{id}")
    public ResponseEntity<ProductDetailResponse> update(
            @PathVariable Long id, @Valid @RequestBody SaveProductRequest request) {
        return ResponseEntity.ok(productManagementService.update(id, request));
    }

    @PatchMapping("/staff/products/{id}/status")
    public ResponseEntity<ProductDetailResponse> changeStatus(
            @PathVariable Long id, @Valid @RequestBody ChangeProductStatusRequest request) {
        return ResponseEntity.ok(productManagementService.changeStatus(id, request));
    }

    @PostMapping("/admin/products")
    public ResponseEntity<ProductDetailResponse> create(@Valid @RequestBody SaveProductRequest request,
            Principal principal) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(productManagementService.create(request, principal.getName()));
    }
}
