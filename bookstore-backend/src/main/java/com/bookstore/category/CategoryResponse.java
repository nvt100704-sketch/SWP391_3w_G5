package com.bookstore.category;

public class CategoryResponse {

    private Long categoryId;
    private String name;
    private String description;
    private long productCount;

    public CategoryResponse(Long categoryId, String name, String description, long productCount) {
        this.categoryId = categoryId;
        this.name = name;
        this.description = description;
        this.productCount = productCount;
    }

    public Long getCategoryId() {
        return categoryId;
    }

    public String getName() {
        return name;
    }

    public String getDescription() {
        return description;
    }

    public long getProductCount() {
        return productCount;
    }
}
