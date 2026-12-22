package com.bookstore.dto.response;

import java.math.BigDecimal;
import java.time.LocalDateTime;

public record VoucherResponse(
        Long voucherId,
        String code,
        String name,
        String discountType,
        BigDecimal discountValue,
        BigDecimal minOrderValue,
        BigDecimal maxDiscount,
        Integer usageLimit,
        Integer usageLimitPerCustomer,
        LocalDateTime startsAt,
        LocalDateTime endsAt,
        String status,
        Long createdByAdminId,
        String createdByEmail,
        boolean saved,
        LocalDateTime savedAt,
        boolean usable,
        boolean used,
        long customerUsedCount,
        int remainingCustomerUses
) {
}
