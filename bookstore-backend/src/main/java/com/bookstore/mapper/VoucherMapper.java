package com.bookstore.mapper;

import com.bookstore.dto.response.ApplyVoucherResponse;
import com.bookstore.dto.response.VoucherResponse;
import com.bookstore.entity.Voucher;

import java.math.BigDecimal;
import java.time.LocalDateTime;

public final class VoucherMapper {

    private VoucherMapper() {
    }

    public static VoucherResponse toResponse(
            Voucher voucher,
            boolean saved,
            LocalDateTime savedAt,
            boolean currentlyActive,
            boolean includeAdminMeta,
            long customerUsedCount
    ) {
        int perCustomerLimit = voucher.getUsageLimitPerCustomer();
        int usedAsInt = (int) Math.min(customerUsedCount, Integer.MAX_VALUE);
        int remainingUses = Math.max(0, perCustomerLimit - usedAsInt);
        boolean usedUp = remainingUses <= 0;

        Long createdByAdminId = includeAdminMeta && voucher.getCreatedBy() != null
                ? voucher.getCreatedBy().getAdminId()
                : null;
        String createdByEmail = includeAdminMeta && voucher.getCreatedBy() != null
                ? voucher.getCreatedBy().getEmail()
                : null;

        return new VoucherResponse(
                voucher.getVoucherId(),
                voucher.getCode(),
                voucher.getName(),
                voucher.getDiscountType(),
                voucher.getDiscountValue(),
                voucher.getMinOrderValue(),
                voucher.getMaxDiscount(),
                voucher.getUsageLimit(),
                perCustomerLimit,
                voucher.getStartsAt(),
                voucher.getEndsAt(),
                voucher.getStatus(),
                createdByAdminId,
                createdByEmail,
                saved,
                savedAt,
                currentlyActive && !usedUp,
                usedUp,
                customerUsedCount,
                remainingUses
        );
    }

    public static ApplyVoucherResponse toApplyResponse(
            Voucher voucher,
            BigDecimal orderSubtotal,
            BigDecimal discountAmount
    ) {
        BigDecimal finalAmount = orderSubtotal.subtract(discountAmount).max(BigDecimal.ZERO);
        return new ApplyVoucherResponse(
                voucher.getVoucherId(),
                voucher.getCode(),
                voucher.getName(),
                voucher.getDiscountType(),
                voucher.getDiscountValue(),
                orderSubtotal,
                discountAmount,
                finalAmount,
                "Áp dụng mã " + voucher.getCode() + " thành công!"
        );
    }
}
