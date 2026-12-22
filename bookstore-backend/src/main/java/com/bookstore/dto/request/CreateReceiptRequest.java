package com.bookstore.dto.request;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.util.List;

public record CreateReceiptRequest(String note, @NotEmpty List<@NotNull @Valid Line> items) {
    public record Line(@NotNull @Positive Long productId,
                       @NotNull @Min(1) @Max(2147483647) @Digits(integer = 10, fraction = 0) BigDecimal deliveredQuantity,
                       @NotNull @Min(value = 1000, message = "Đơn giá nhập tối thiểu là 1.000đ.")
                       @Digits(integer = 13, fraction = 0, message = "Đơn giá nhập phải là số nguyên, tối đa 13 chữ số.")
                       BigDecimal unitCost) {}
}
