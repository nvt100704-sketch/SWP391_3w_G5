package com.bookstore.order;

import java.util.List;
import java.math.BigDecimal;
import java.time.Instant;

public final class OrderManagementResponse {
    private OrderManagementResponse() {}

    public record Row(OrderResponse order, Long customerId, String customerName,
                      String recipientName, String recipientPhone, List<ShopOrder.Status> allowedStatuses) {}
    public record Detail(OrderResponse.Detail detail, Long customerId, String customerName, String customerEmail,
                         Long staffId, String staffEmail, BigDecimal voucherDiscount, Instant placedAt, List<ShopOrder.Status> allowedStatuses) {}
    public record Page(List<Row> items, int page, int totalPages, long totalElements) {}
}
