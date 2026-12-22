package com.bookstore.entity;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.Instant;

@Entity
@Table(name = "payments")
public class OrderPayment {
    public enum Status { PENDING, PAID, FAILED, EXPIRED }

    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "payment_id")
    public Long id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "order_id", nullable = false)
    public ShopOrder order;
    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10)
    public ShopOrder.Method method;
    @Column(nullable = false, precision = 15, scale = 2)
    public BigDecimal amount;
    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    public Status status;
    @Column(name = "merchant_ref", unique = true, length = 100)
    public String merchantRef;
    @Column(name = "gateway_txn_ref", unique = true, length = 100)
    public String gatewayTxnRef;
    @Column(name = "gateway_response_code", length = 20)
    public String gatewayResponseCode;
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "confirmed_by")
    public Staff confirmedBy;
    @Convert(converter = UtcInstantConverter.class)
    @Column(name = "created_at", nullable = false)
    public Instant createdAt;
    @Convert(converter = UtcInstantConverter.class)
    @Column(name = "paid_at")
    public Instant paidAt;

    public OrderPayment(ShopOrder order, String merchantRef, Instant createdAt) {
        this.order = order;
        this.method = order.paymentMethod;
        this.amount = order.totalAmount;
        this.status = Status.PENDING;
        this.merchantRef = merchantRef;
        this.createdAt = createdAt;
    }

    protected OrderPayment() {}
}
