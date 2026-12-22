package com.bookstore.dto.request;

import jakarta.validation.constraints.NotBlank;

public record UpdateVoucherStatusRequest(
        @NotBlank(message = "Trạng thái voucher không được để trống")
        String status
) {
}
