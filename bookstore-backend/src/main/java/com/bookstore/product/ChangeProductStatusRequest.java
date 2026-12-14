package com.bookstore.product;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;

public record ChangeProductStatusRequest(
        @NotBlank(message = "Vui lòng chọn trạng thái")
        @Pattern(regexp = "ACTIVE|INACTIVE|OUT_OF_STOCK", message = "Trạng thái không hợp lệ")
        String status
) {
}
