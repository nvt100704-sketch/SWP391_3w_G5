package com.bookstore.dto.response;

import java.util.List;

public class PagedCategoryResponse {

    private List<CategoryResponse> items;
    private int page;
    private int size;
    private long totalElements;
    private int totalPages;

    public PagedCategoryResponse(
            List<CategoryResponse> items,
            int page,
            int size,
            long totalElements,
            int totalPages
    ) {
        this.items = items;
        this.page = page;
        this.size = size;
        this.totalElements = totalElements;
        this.totalPages = totalPages;
    }

    public List<CategoryResponse> getItems() {
        return items;
    }

    public int getPage() {
        return page;
    }

    public int getSize() {
        return size;
    }

    public long getTotalElements() {
        return totalElements;
    }

    public int getTotalPages() {
        return totalPages;
    }
}