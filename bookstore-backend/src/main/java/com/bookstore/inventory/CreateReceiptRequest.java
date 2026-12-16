package com.bookstore.inventory;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.util.List;

public record CreateReceiptRequest(@Size(max = 200) String supplierName, @Size(max = 100) String invoiceNumber,
                                   String note, @NotEmpty List<@NotNull @Valid Line> items) {
    public record Line(@NotNull @Positive Long productId,
                       @NotNull @Min(1) @Max(2147483647) @Digits(integer = 10, fraction = 0) BigDecimal deliveredQuantity,
                       @NotNull @Positive @Digits(integer = 13, fraction = 2) BigDecimal unitCost) {}
}
