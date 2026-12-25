package com.bookstore.dto.request;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;

import java.math.BigDecimal;
import java.util.List;

public record CheckoutRequest(
        @NotBlank(message = "Vui lòng nhập tên người nhận")
        @Size(max = 150, message = "Tên người nhận tối đa 150 ký tự")
        String recipientName,

        @NotBlank(message = "Vui lòng nhập số điện thoại")
        @Pattern(regexp = "\\+?[0-9]{8,15}", message = "Số điện thoại phải có từ 8 đến 15 chữ số")
        String recipientPhone,

        @NotBlank(message = "Vui lòng nhập địa chỉ giao hàng")
        @Size(max = 500, message = "Địa chỉ giao hàng tối đa 500 ký tự")
        String shippingAddress,

        @NotBlank(message = "Vui lòng chọn phương thức thanh toán")
        @Pattern(regexp = "COD|VNPAY", message = "Phương thức thanh toán không hợp lệ")
        String paymentMethod,

        @NotNull @PositiveOrZero
        BigDecimal expectedTotal,

        @NotEmpty
        List<@NotNull @Valid Selection> selectedItems,

        @Size(max = 50, message = "Mã giảm giá tối đa 50 ký tự")
        String voucherCode
) {
    public record Selection(@NotNull @Positive Long productId, @Positive int quantity) {}
}
