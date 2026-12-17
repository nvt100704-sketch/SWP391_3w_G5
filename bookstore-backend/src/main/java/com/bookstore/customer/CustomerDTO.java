package com.bookstore.customer;

import com.bookstore.common.util.PublicRecordCode;
import com.fasterxml.jackson.annotation.JsonProperty;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDateTime;
import java.util.List;

/** Back-office responses only; never serialize Customer or its sensitive fields. */
public final class CustomerDTO {
    private CustomerDTO() {}
    public record Summary(Long customerId, String fullName, String email, String phone, String status) {
        @JsonProperty("customerCode") public String customerCode() { return PublicRecordCode.customer(customerId); }
    }
    public record OrderSummary(Long orderId, String status, String paymentMethod,
                               BigDecimal totalAmount, Instant createdAt) {
        @JsonProperty("orderCode") public String orderCode() { return PublicRecordCode.order(orderId); }
    }
    public record PageResponse<T>(List<T> items, int page, int size, long totalElements, int totalPages) {}
    public record StatusChange(Long changeId, String previousStatus, String status, String reason,
                               Long adminId, Instant changedAt) {}
    public record Detail(Long customerId, String fullName, String email, String phone,
                         boolean hasAddress, String status, LocalDateTime createdAt,
                         PageResponse<OrderSummary> orders, List<StatusChange> statusHistory) {
        @JsonProperty("customerCode") public String customerCode() { return PublicRecordCode.customer(customerId); }
    }
}
