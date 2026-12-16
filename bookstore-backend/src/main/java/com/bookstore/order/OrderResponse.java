package com.bookstore.order;

import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

public record OrderResponse(
        Long orderId, String orderCode, ShopOrder.Status status, ShopOrder.Method paymentMethod, String paymentStatus,
        BigDecimal totalAmount, Instant createdAt, Instant paymentExpiresAt, boolean canRetryPayment,
        boolean cancelPending, boolean canCancel, String cancelDisabledReason
) {
    public record Line(Long productId, String name, int quantity, BigDecimal unitPrice, String imageUrl) {}
    public record Checkout(List<Line> items, BigDecimal subtotal, BigDecimal shippingFee, BigDecimal voucherDiscount, String voucherCode, BigDecimal totalAmount) {}
    public record Detail(
            OrderResponse order, String recipientName, String recipientPhone, String shippingAddress,
            BigDecimal subtotal, BigDecimal shippingFee, BigDecimal voucherDiscount, Instant confirmedAt, Instant deliveredAt,
            Instant canceledAt, String cancelReason, List<Line> items
    ) {}
    public record History(List<OrderResponse> items, int page, int totalPages) {}
    public record Placed(Long orderId, String orderCode, String paymentUrl) {}
    public record Cancellation(@Size(max = 500, message = "Lý do hủy tối đa 500 ký tự") String reason) {}
}
