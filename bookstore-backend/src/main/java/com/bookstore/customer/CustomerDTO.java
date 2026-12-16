package com.bookstore.customer;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDateTime;
import java.util.List;

/** Back-office responses only; never serialize Customer or its sensitive fields. */
public final class CustomerDTO {
    private CustomerDTO() {}
    public record Summary(Long customerId, String fullName, String email, String phone, String status) {}
    public record OrderSummary(Long orderId, String status, String paymentMethod,
                               BigDecimal totalAmount, Instant createdAt) {}
    public record PageResponse<T>(List<T> items, int page, int size, long totalElements, int totalPages) {}
    public record Detail(Long customerId, String fullName, String email, String phone,
                         boolean hasAddress, String status, LocalDateTime createdAt,
                         PageResponse<OrderSummary> orders) {}
}
