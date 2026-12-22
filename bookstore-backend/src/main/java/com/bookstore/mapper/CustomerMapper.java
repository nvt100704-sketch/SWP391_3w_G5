package com.bookstore.mapper;
import com.bookstore.dto.response.CustomerDTO;
import com.bookstore.entity.Customer;
import com.bookstore.entity.CustomerStatusHistory;
import com.bookstore.repository.CustomerRepository;

import org.springframework.data.domain.Page;
import java.util.List;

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
    public static CustomerDTO.OrderSummary order(CustomerRepository.OrderView order) {
        return new CustomerDTO.OrderSummary(order.getOrderId(), order.getStatus().name(),
                order.getPaymentMethod().name(), order.getTotalAmount(), order.getCreatedAt());
    }
    public static <T> CustomerDTO.PageResponse<T> page(Page<T> result) {
        return new CustomerDTO.PageResponse<>(result.getContent(), result.getNumber(),
                result.getSize(), result.getTotalElements(), result.getTotalPages());
    }
    public static CustomerDTO.StatusChange change(CustomerStatusHistory h) {
        return new CustomerDTO.StatusChange(h.getId(), h.getPreviousStatus(), h.getStatus(), h.getReason(),
                h.getAdmin().getAdminId(), h.getChangedAt());
    }
    public static CustomerDTO.Detail detail(Customer customer, Page<CustomerDTO.OrderSummary> orders,
                                            List<CustomerDTO.StatusChange> history) {
        var s = summary(customer);
        return new CustomerDTO.Detail(s.customerId(), s.fullName(), s.email(), s.phone(),
                customer.getAddress() != null && !customer.getAddress().isBlank(), s.status(),
                customer.getCreatedAt(), page(orders), history);
    }
}
