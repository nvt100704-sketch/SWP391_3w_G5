package com.bookstore.cart;

import jakarta.validation.constraints.NotNull;

public record SelectCartItemRequest(@NotNull Boolean selected) {
}
