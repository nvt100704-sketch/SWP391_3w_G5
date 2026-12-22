package com.bookstore.dto.response;
import com.bookstore.entity.ShopOrder;

import com.bookstore.util.PublicRecordCode;
import com.fasterxml.jackson.annotation.JsonProperty;

import java.util.List;
import java.math.BigDecimal;
import java.time.Instant;

public final class OrderManagementResponse {
    private OrderManagementResponse() {}

    public record Row(OrderResponse order, Long customerId, String customerName,
                      String recipientName, String recipientPhone, List<ShopOrder.Status> allowedStatuses) {
        @JsonProperty("customerCode") public String customerCode() { return PublicRecordCode.customer(customerId); }
    }
    public record Detail(OrderResponse.Detail detail, Long customerId, String customerName, String customerEmail,
                         Long staffId, String staffEmail, BigDecimal voucherDiscount, Instant placedAt, List<ShopOrder.Status> allowedStatuses) {
        @JsonProperty("customerCode") public String customerCode() { return PublicRecordCode.customer(customerId); }
    }
    public record Page(List<Row> items, int page, int totalPages, long totalElements) {}
}
