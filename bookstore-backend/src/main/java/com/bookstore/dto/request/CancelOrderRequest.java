package com.bookstore.dto.request;

import jakarta.validation.constraints.Size;

public record CancelOrderRequest(
        @Size(max = 500, message = "Lý do hủy tối đa 500 ký tự") String reason
) {}
