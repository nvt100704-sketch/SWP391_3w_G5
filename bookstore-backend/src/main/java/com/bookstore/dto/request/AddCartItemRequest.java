package com.bookstore.dto.request;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Digits;
import java.math.BigDecimal;

public record AddCartItemRequest(@NotNull Long productId,
        @NotNull @Min(1) @Max(2147483647) @Digits(integer = 10, fraction = 0) BigDecimal quantity) {
}
