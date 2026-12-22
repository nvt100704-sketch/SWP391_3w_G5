package com.bookstore.dto.request;

import jakarta.validation.constraints.*;

import java.math.BigDecimal;
import java.time.LocalDateTime;

public record CreateVoucherRequest(
        @NotBlank(message = "Mã voucher không được để trống")
        @Size(max = 50, message = "Mã voucher tối đa 50 ký tự")
        @Pattern(regexp = "^[A-Za-z0-9_-]+$", message = "Mã voucher chỉ gồm chữ, số, dấu gạch ngang hoặc gạch dưới")
        String code,

        @NotBlank(message = "Tên voucher không được để trống")
        @Size(max = 150, message = "Tên voucher tối đa 150 ký tự")
        String name,

        @NotBlank(message = "Loại giảm giá không được để trống")
        String discountType,

        @NotNull(message = "Giá trị giảm không được để trống")
        @DecimalMin(value = "0.01", message = "Giá trị giảm phải lớn hơn 0")
        BigDecimal discountValue,

        @NotNull(message = "Giá trị đơn hàng tối thiểu không được để trống")
        @DecimalMin(value = "0", message = "Đơn hàng tối thiểu không được âm")
        BigDecimal minOrderValue,

        @DecimalMin(value = "0.01", message = "Mức giảm tối đa phải lớn hơn 0")
        BigDecimal maxDiscount,

        @NotNull(message = "Giới hạn lượt dùng không được để trống")
        @Min(value = 1, message = "Giới hạn lượt dùng phải lớn hơn hoặc bằng 1")
        Integer usageLimit,

        @Min(value = 1, message = "Giới hạn lượt dùng mỗi khách phải lớn hơn hoặc bằng 1")
        Integer usageLimitPerCustomer,

        @NotNull(message = "Thời gian bắt đầu không được để trống")
        LocalDateTime startsAt,

        @NotNull(message = "Thời gian kết thúc không được để trống")
        LocalDateTime endsAt,

        String status
) {
}

