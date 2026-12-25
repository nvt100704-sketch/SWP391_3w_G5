package com.bookstore.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

import java.util.Set;

public record CreateNotificationRequest(
        boolean allCustomers,
        Set<@NotNull @Positive Long> recipientIds,

        @NotBlank(message = "Vui lòng nhập tiêu đề.")
        @Size(max = 200, message = "Tiêu đề tối đa 200 ký tự.")
        String title,

        @NotBlank(message = "Vui lòng nhập nội dung thông báo.")
        String message
) {}
