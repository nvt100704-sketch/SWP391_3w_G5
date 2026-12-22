package com.bookstore.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record OrderStatusRequest(
        @NotBlank(message = "Thiếu trạng thái hiện tại.") String expectedStatus,
        @NotBlank(message = "Vui lòng chọn trạng thái mới.") String status,
        @Size(max = 500, message = "Lý do hủy tối đa 500 ký tự.") String cancelReason
) {}
