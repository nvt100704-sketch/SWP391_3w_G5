package com.bookstore.dto.response;

import java.util.List;

public class PagedProductResponse {

    private List<ProductListItemResponse> items;
    private int page;
    private int size;
    private long totalElements;
    private int totalPages;

    public PagedProductResponse(
            List<ProductListItemResponse> items,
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

    public List<ProductListItemResponse> getItems() {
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
