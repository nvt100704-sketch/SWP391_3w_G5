package com.bookstore.cart;

import java.util.List;

public record CartResponse(List<CartItemResponse> items, List<String> notices) {
}
