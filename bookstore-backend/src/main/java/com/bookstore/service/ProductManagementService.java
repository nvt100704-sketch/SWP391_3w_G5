package com.bookstore.service;

import com.bookstore.dto.request.ChangeProductStatusRequest;
import com.bookstore.dto.request.SaveProductRequest;
import com.bookstore.dto.response.PagedProductResponse;
import com.bookstore.dto.response.ProductCategoryOption;
import com.bookstore.dto.response.ProductDetailResponse;
import com.bookstore.entity.Admin;
import com.bookstore.entity.Book;
import com.bookstore.entity.Category;
import com.bookstore.entity.Inventory;
import com.bookstore.entity.Product;
import com.bookstore.entity.Stationery;
import com.bookstore.exception.BusinessException;
import com.bookstore.repository.AdminRepository;
import com.bookstore.repository.BookRepository;
import com.bookstore.repository.CategoryRepository;
import com.bookstore.repository.InventoryRepository;
import com.bookstore.repository.ProductRepository;
import com.bookstore.repository.StationeryRepository;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class ProductManagementService {

    private static final int MAX_PAGE_SIZE = 48;

    private final ProductRepository productRepository;
    private final ProductService productService;
    private final CategoryRepository categoryRepository;
    private final AdminRepository adminRepository;
    private final InventoryRepository inventoryRepository;
    private final BookRepository bookRepository;
    private final StationeryRepository stationeryRepository;

    public ProductManagementService(
            ProductRepository productRepository, ProductService productService,
            CategoryRepository categoryRepository, AdminRepository adminRepository,
            InventoryRepository inventoryRepository, BookRepository bookRepository,
            StationeryRepository stationeryRepository) {
        this.productRepository = productRepository;
        this.productService = productService;
        this.categoryRepository = categoryRepository;
        this.adminRepository = adminRepository;
        this.inventoryRepository = inventoryRepository;
        this.bookRepository = bookRepository;
        this.stationeryRepository = stationeryRepository;
    }

    @Transactional(readOnly = true)
    public PagedProductResponse getProducts(String keyword, String status, Long categoryId, int page, int size) {
        int pageNumber = Math.max(0, page);
        int pageSize = Math.clamp(size, 1, MAX_PAGE_SIZE);
        Sort newestFirst = Sort.by(Sort.Direction.DESC, "createdAt", "productId");
        PageRequest request = PageRequest.of(pageNumber, pageSize, newestFirst);

        Page<Product> products = productRepository.searchManagedProducts(
                keyword.strip(), status.strip(), categoryId, request);
        return productService.toPagedResponse(products);
    }

    @Transactional(readOnly = true)
    public List<ProductCategoryOption> getProductCategories() {
        return productRepository.findManagedProductCategories();
    }

    @Transactional(readOnly = true)
    public ProductDetailResponse getProduct(Long id) {
        Product product = productRepository.findByProductIdAndDeletedAtIsNull(id)
                .orElseThrow(this::productNotFound);
        return productService.toDetailResponse(product);
    }

    @Transactional
    public ProductDetailResponse create(SaveProductRequest request, String email) {
        Admin admin = adminRepository.findByEmailIgnoreCaseAndDeletedAtIsNull(email)
                .orElseThrow(() -> new BusinessException("Tài khoản quản trị không hợp lệ", HttpStatus.FORBIDDEN));

        Product product = new Product();
        product.setManagedByAdmin(admin);
        product.setStatus("INACTIVE");
        applyDetails(product, request);
        productRepository.save(product);
        saveTypeDetails(product, request);

        createEmptyInventory(product.getProductId());
        return productService.toDetailResponse(product);
    }

    private void createEmptyInventory(Long productId) {
        Inventory inventory = new Inventory();
        inventory.setProductId(productId);
        inventory.setOnHandQuantity(0);
        inventory.setReservedQuantity(0);
        inventoryRepository.save(inventory);
    }

    @Transactional
    public ProductDetailResponse update(Long id, SaveProductRequest request) {
        Product product = productRepository.findForUpdate(id).orElseThrow(this::productNotFound);
        String previousType = product.getProductType();
        applyDetails(product, request);

        if (!previousType.equals(request.productType())) {
            deletePreviousDetails(id, previousType);
        }
        saveTypeDetails(product, request);
        return productService.toDetailResponse(product);
    }

    @Transactional
    public ProductDetailResponse changeStatus(Long id, ChangeProductStatusRequest request) {
        Product product = productRepository.findForUpdate(id).orElseThrow(this::productNotFound);
        product.setStatus(request.status());
        return productService.toDetailResponse(product);
    }

    private void applyDetails(Product product, SaveProductRequest request) {
        Category currentCategory = product.getCategory();
        if (currentCategory == null || !currentCategory.getCategoryId().equals(request.categoryId())) {
            product.setCategory(getActiveCategory(request.categoryId()));
        }
        product.setName(request.name().strip());
        product.setProductType(request.productType());
        product.setSellingPrice(request.sellingPrice());
        product.setDescription(clean(request.description()));
        product.setImageUrl(clean(request.imageUrl()));
    }

    private Category getActiveCategory(Long categoryId) {
        return categoryRepository.findByCategoryIdAndDeletedAtIsNullAndStatus(categoryId, "ACTIVE")
                .orElseThrow(() -> new BusinessException("Danh mục không khả dụng", HttpStatus.BAD_REQUEST));
    }

    private void deletePreviousDetails(Long productId, String previousType) {
        if ("BOOK".equals(previousType)) {
            bookRepository.deleteById(productId);
        } else if ("STATIONERY".equals(previousType)) {
            stationeryRepository.deleteById(productId);
        }
    }

    private void saveTypeDetails(Product product, SaveProductRequest request) {
        Long productId = product.getProductId();
        if ("BOOK".equals(product.getProductType())) {
            Book book = bookRepository.findById(productId).orElseGet(Book::new);
            book.setProductId(productId);
            book.setAuthorName(clean(request.authorName()));
            book.setPublisherName(clean(request.publisherName()));
            bookRepository.save(book);
        } else {
            Stationery stationery = stationeryRepository.findById(productId).orElseGet(Stationery::new);
            stationery.setProductId(productId);
            stationery.setBrandName(clean(request.brandName()));
            stationeryRepository.save(stationery);
        }
    }

    private String clean(String value) {
        return value == null || value.isBlank() ? null : value.strip();
    }

    private BusinessException productNotFound() {
        return new BusinessException("Không tìm thấy sản phẩm", HttpStatus.NOT_FOUND);
    }
}
