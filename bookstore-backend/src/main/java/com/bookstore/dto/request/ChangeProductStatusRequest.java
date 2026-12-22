package com.bookstore.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;

public record ChangeProductStatusRequest(
        @NotBlank(message = "Vui lòng chọn trạng thái")
        @Pattern(regexp = "ACTIVE|INACTIVE", message = "Trạng thái không hợp lệ")
        String status
) {
}
