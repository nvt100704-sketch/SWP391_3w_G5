package com.bookstore.inventory;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Digits;
import java.math.BigDecimal;

public record ImportStockRequest(@NotNull @Min(value = 1, message = "Số lượng nhập phải là số nguyên dương") @Max(2147483647) @Digits(integer = 10, fraction = 0, message = "Số lượng phải là số nguyên") BigDecimal quantity,
                                 String note) {
}
