package com.bookstore.dto.response;

import java.math.BigDecimal;

public class ProductDetailResponse {

    private Long productId;
    private String name;
    private String productType;
    private String description;
    private String status;
    private BigDecimal sellingPrice;
    private String imageUrl;
    private Long categoryId;
    private String categoryName;
    private int availableStock;
    private String authorName;
    private String publisherName;
    private String brandName;

    public ProductDetailResponse(
            Long productId,
            String name,
            String productType,
            String description,
            String status,
            BigDecimal sellingPrice,
            String imageUrl,
            Long categoryId,
            String categoryName,
            int availableStock,
            String authorName,
            String publisherName,
            String brandName
    ) {
        this.productId = productId;
        this.name = name;
        this.productType = productType;
        this.description = description;
        this.status = status;
        this.sellingPrice = sellingPrice;
        this.imageUrl = imageUrl;
        this.categoryId = categoryId;
        this.categoryName = categoryName;
        this.availableStock = availableStock;
        this.authorName = authorName;
        this.publisherName = publisherName;
        this.brandName = brandName;
    }

    public Long getProductId() {
        return productId;
    }

    public String getName() {
        return name;
    }

    public String getProductType() {
        return productType;
    }

    public String getDescription() {
        return description;
    }

    public String getStatus() {
        return status;
    }

    public BigDecimal getSellingPrice() {
        return sellingPrice;
    }

    public String getImageUrl() {
        return imageUrl;
    }

    public Long getCategoryId() {
        return categoryId;
    }

    public String getCategoryName() {
        return categoryName;
    }

    public int getAvailableStock() {
        return availableStock;
    }

    public String getAuthorName() {
        return authorName;
    }

    public String getPublisherName() {
        return publisherName;
    }

    public String getBrandName() {
        return brandName;
    }
}
