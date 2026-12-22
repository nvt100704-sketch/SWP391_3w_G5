package com.bookstore.dto.request;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import java.math.BigDecimal;

public record ApplyVoucherRequest(
        @NotBlank(message = "Vui lòng nhập mã giảm giá")
        String code,

        @NotNull(message = "Giá trị đơn hàng không được để trống")
        @DecimalMin(value = "0", message = "Giá trị đơn hàng không hợp lệ")
        BigDecimal orderSubtotal
) {
}
