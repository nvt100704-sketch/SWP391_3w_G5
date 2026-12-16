package com.bookstore.customer;

import java.util.List;

/** Back-office responses only; never serialize Customer or its sensitive fields. */
public final class CustomerDTO {
    private CustomerDTO() {}
    public record Summary(Long customerId, String fullName, String email, String phone, String status) {}
    public record PageResponse<T>(List<T> items, int page, int size, long totalElements, int totalPages) {}
}
