package com.bookstore.entity;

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
    public Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "customer_id", nullable = false)
    public Customer customer;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "staff_id")
    public Staff staff;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "voucher_id")
    public Voucher voucher;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    public Status status;
    @Enumerated(EnumType.STRING)
    @Column(name = "payment_method", nullable = false, length = 10)
    public Method paymentMethod;
    @Column(name = "recipient_name", nullable = false, length = 150)
    public String recipientName;
    @Column(name = "recipient_phone", nullable = false, length = 20)
    public String recipientPhone;
    @Column(name = "shipping_address", nullable = false, columnDefinition = "TEXT")
    public String shippingAddress;
    @Column(nullable = false, precision = 15, scale = 2)
    public BigDecimal subtotal;
    @Column(name = "voucher_discount", nullable = false, precision = 15, scale = 2)
    public BigDecimal voucherDiscount = BigDecimal.ZERO;
    @Column(name = "shipping_fee", nullable = false, precision = 15, scale = 2)
    public BigDecimal shippingFee;
    @Column(name = "total_amount", nullable = false, precision = 15, scale = 2)
    public BigDecimal totalAmount;
    @Convert(converter = UtcInstantConverter.class)
    @Column(name = "created_at", nullable = false)
    public Instant createdAt;
    @Convert(converter = UtcInstantConverter.class)
    @Column(name = "placed_at")
    public Instant placedAt;
    @Convert(converter = UtcInstantConverter.class)
    @Column(name = "confirmed_at")
    public Instant confirmedAt;
    @Convert(converter = UtcInstantConverter.class)
    @Column(name = "delivered_at")
    public Instant deliveredAt;
    @Convert(converter = UtcInstantConverter.class)
    @Column(name = "canceled_at")
    public Instant canceledAt;
    @Column(name = "cancel_reason", columnDefinition = "TEXT")
    public String cancelReason;
}
