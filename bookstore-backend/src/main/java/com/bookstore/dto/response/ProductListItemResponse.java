package com.bookstore.dto.response;

import java.math.BigDecimal;

public class ProductListItemResponse {

    private Long productId;
    private String name;
    private String productType;
    private Long categoryId;
    private String categoryName;
    private BigDecimal sellingPrice;
    private String imageUrl;
    private String status;
    private int availableStock;

    public ProductListItemResponse(
            Long productId,
            String name,
            String productType,
            Long categoryId,
            String categoryName,
            BigDecimal sellingPrice,
            String imageUrl,
            String status,
            int availableStock
    ) {
        this.productId = productId;
        this.name = name;
        this.productType = productType;
        this.categoryId = categoryId;
        this.categoryName = categoryName;
        this.sellingPrice = sellingPrice;
        this.imageUrl = imageUrl;
        this.status = status;
        this.availableStock = availableStock;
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

    public Long getCategoryId() {
        return categoryId;
    }

    public String getCategoryName() {
        return categoryName;
    }

    public BigDecimal getSellingPrice() {
        return sellingPrice;
    }

    public String getImageUrl() {
        return imageUrl;
    }

    public String getStatus() {
        return status;
    }

    public int getAvailableStock() {
        return availableStock;
    }
}
