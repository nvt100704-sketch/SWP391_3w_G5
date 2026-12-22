package com.bookstore.dto.response;

import java.math.BigDecimal;

public record CartItemResponse(Long cartItemId, Long productId, String name, String imageUrl,
                               BigDecimal unitPrice, int quantity, int availableStock, String status, boolean deleted, boolean selected) {
}
