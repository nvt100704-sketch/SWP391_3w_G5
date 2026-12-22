package com.bookstore.dto.request;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.util.List;

public record ReviewReceiptRequest(@NotEmpty List<@NotNull @Valid Line> items) {
    public record Line(@NotNull @Positive Long productId,
                       @NotNull @Min(0) @Max(2147483647) @Digits(integer = 10, fraction = 0) BigDecimal acceptedQuantity,
                       @Size(max = 500) String rejectionReason) {}
}
