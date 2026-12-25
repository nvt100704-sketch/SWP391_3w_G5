package com.bookstore.entity;

import jakarta.persistence.*;

import java.math.BigDecimal;
import java.time.Instant;

@Entity
@Table(name = "payments")
public class OrderPayment {
    public enum Status { PENDING, PAID, FAILED, EXPIRED }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "payment_id")
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "order_id", nullable = false)
    private ShopOrder order;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10)
    private ShopOrder.Method method;

    @Column(nullable = false, precision = 15, scale = 2)
    private BigDecimal amount;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private Status status;

    @Column(name = "merchant_ref", unique = true, length = 100)
    private String merchantRef;

    @Column(name = "gateway_txn_ref", unique = true, length = 100)
    private String gatewayTxnRef;

    @Column(name = "gateway_response_code", length = 20)
    private String gatewayResponseCode;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "confirmed_by")
    private Staff confirmedBy;

    @Convert(converter = UtcInstantConverter.class)
    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    @Convert(converter = UtcInstantConverter.class)
    @Column(name = "paid_at")
    private Instant paidAt;

    public OrderPayment(ShopOrder order, String merchantRef, Instant createdAt) {
        this.order = order;
        this.method = order.getPaymentMethod();
        this.amount = order.getTotalAmount();
        this.status = Status.PENDING;
        this.merchantRef = merchantRef;
        this.createdAt = createdAt;
    }

    protected OrderPayment() {
    }

    public void confirmVnpay(String transactionNumber) {
        status = Status.PAID;
        gatewayTxnRef = transactionNumber;
        gatewayResponseCode = "00";
        paidAt = Instant.now();
    }

    public void confirmCod(Staff staff, Instant time) {
        status = Status.PAID;
        confirmedBy = staff;
        paidAt = time;
    }

    public void markFailed() {
        status = Status.FAILED;
    }

    public void recordVnpayFailure(String responseCode) {
        gatewayResponseCode = responseCode;
        markFailed();
    }

    public void expire() {
        status = Status.EXPIRED;
    }

    public ShopOrder.Method getMethod() {
        return method;
    }

    public BigDecimal getAmount() {
        return amount;
    }

    public Status getStatus() {
        return status;
    }

    public String getMerchantRef() {
        return merchantRef;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public Instant getPaidAt() {
        return paidAt;
    }
}
