package com.bookstore.dto.response;

import java.math.BigDecimal;

public record ApplyVoucherResponse(
        Long voucherId,
        String code,
        String name,
        String discountType,
        BigDecimal discountValue,
        BigDecimal orderSubtotal,
        BigDecimal discountAmount,
        BigDecimal finalAmount,
        String message
) {
}
