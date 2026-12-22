package com.bookstore.dto.response;

import java.util.List;

public record CartResponse(List<CartItemResponse> items, List<String> notices) {
}
