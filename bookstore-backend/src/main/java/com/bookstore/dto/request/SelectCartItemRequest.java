package com.bookstore.dto.request;

import jakarta.validation.constraints.NotNull;

public record SelectCartItemRequest(@NotNull Boolean selected) {
}
