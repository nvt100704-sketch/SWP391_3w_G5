package com.bookstore.customer;

import org.springframework.data.domain.Page;

public final class CustomerMapper {
    private CustomerMapper() {}
    private static String maskEmail(String value) {
        if (value == null || value.isBlank()) return null;
        int at = value.indexOf('@');
        if (at <= 0) return "****";
        return value.substring(0, Math.min(2, Math.max(0, at-1))) + "****" + value.substring(at);
    }
    private static String maskPhone(String value) {
        if (value == null || value.isBlank()) return null;
        if (value.length() < 8) return "****";
        return value.substring(0, 3) + "****" + value.substring(value.length()-3);
    }
    public static CustomerDTO.Summary summary(Customer customer) {
        return new CustomerDTO.Summary(customer.getCustomerId(), customer.getFullName(),
                maskEmail(customer.getEmail()), maskPhone(customer.getPhone()), customer.getStatus());
    }
    public static <T> CustomerDTO.PageResponse<T> page(Page<T> result) {
        return new CustomerDTO.PageResponse<>(result.getContent(), result.getNumber(),
                result.getSize(), result.getTotalElements(), result.getTotalPages());
    }
}
