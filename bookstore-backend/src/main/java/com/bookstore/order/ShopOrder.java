package com.bookstore.order;

import com.bookstore.customer.Customer;
import com.bookstore.staff.Staff;
import com.bookstore.voucher.Voucher;
import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.Instant;

@Entity
@Table(name = "orders")
public class ShopOrder {
    public enum Status {
        PENDING_PAYMENT, PENDING_CONFIRMATION, CONFIRMED, SHIPPING, DELIVERED, CANCELED, PAYMENT_EXPIRED
    }

    public enum Method { COD, VNPAY }

    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "order_id")
    Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "customer_id", nullable = false)
    Customer customer;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "staff_id")
    Staff staff;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "voucher_id")
    Voucher voucher;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    Status status;
    @Enumerated(EnumType.STRING)
    @Column(name = "payment_method", nullable = false, length = 10)
    Method paymentMethod;
    @Column(name = "recipient_name", nullable = false, length = 150)
    String recipientName;
    @Column(name = "recipient_phone", nullable = false, length = 20)
    String recipientPhone;
    @Column(name = "shipping_address", nullable = false, columnDefinition = "TEXT")
    String shippingAddress;
    @Column(nullable = false, precision = 15, scale = 2)
    BigDecimal subtotal;
    @Column(name = "voucher_discount", nullable = false, precision = 15, scale = 2)
    BigDecimal voucherDiscount = BigDecimal.ZERO;
    @Column(name = "shipping_fee", nullable = false, precision = 15, scale = 2)
    BigDecimal shippingFee;
    @Column(name = "total_amount", nullable = false, precision = 15, scale = 2)
    BigDecimal totalAmount;
    @Convert(converter = UtcInstantConverter.class)
    @Column(name = "created_at", nullable = false)
    Instant createdAt;
    @Convert(converter = UtcInstantConverter.class)
    @Column(name = "placed_at")
    Instant placedAt;
    @Convert(converter = UtcInstantConverter.class)
    @Column(name = "confirmed_at")
    Instant confirmedAt;
    @Convert(converter = UtcInstantConverter.class)
    @Column(name = "delivered_at")
    Instant deliveredAt;
    @Convert(converter = UtcInstantConverter.class)
    @Column(name = "canceled_at")
    Instant canceledAt;
    @Column(name = "cancel_reason", columnDefinition = "TEXT")
    String cancelReason;
}
