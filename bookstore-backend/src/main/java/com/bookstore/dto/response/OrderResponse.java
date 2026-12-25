package com.bookstore.dto.response;

import com.bookstore.entity.ShopOrder;
import com.bookstore.util.PublicRecordCode;
import com.fasterxml.jackson.annotation.JsonProperty;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

public record OrderResponse(
        Long orderId,
        ShopOrder.Status status,
        ShopOrder.Method paymentMethod,
        String paymentStatus,
        BigDecimal totalAmount,
        Instant createdAt,
        Instant paymentExpiresAt,
        boolean canRetryPayment,
        boolean cancelPending,
        boolean canCancel,
        String cancelDisabledReason
) {
    @JsonProperty("orderCode")
    public String orderCode() {
        return PublicRecordCode.order(orderId);
    }

    public record Line(Long productId, String name, int quantity, BigDecimal unitPrice, String imageUrl) {}

    public record Checkout(
            List<Line> items,
            BigDecimal subtotal,
            String voucherCode,
            BigDecimal voucherDiscount,
            BigDecimal shippingFee,
            BigDecimal totalAmount
    ) {}

    public record Placed(Long orderId, String paymentUrl) {
        @JsonProperty("orderCode")
        public String orderCode() {
            return PublicRecordCode.order(orderId);
        }
    }

    public record History(List<OrderResponse> items, int page, int totalPages) {}

    public record Detail(
            OrderResponse order,
            String recipientName,
            String recipientPhone,
            String shippingAddress,
            BigDecimal subtotal,
            String voucherCode,
            BigDecimal voucherDiscount,
            BigDecimal shippingFee,
            Instant confirmedAt,
            Instant deliveredAt,
            Instant canceledAt,
            String cancelReason,
            List<Line> items
    ) {}
}
