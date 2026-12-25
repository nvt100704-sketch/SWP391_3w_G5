package com.bookstore.entity;

import jakarta.persistence.*;

import java.math.BigDecimal;
import java.time.Duration;
import java.time.Instant;

@Entity
@Table(name = "orders")
public class ShopOrder {
    public static final Duration PAYMENT_WINDOW = Duration.ofMinutes(10);

    public enum Status {
        PENDING_PAYMENT, PENDING_CONFIRMATION, CONFIRMED, SHIPPING, DELIVERED, CANCELED, PAYMENT_EXPIRED
    }

    public enum Method { COD, VNPAY }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "order_id")
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "customer_id", nullable = false)
    private Customer customer;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "staff_id")
    private Staff staff;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "voucher_id")
    private Voucher voucher;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    private Status status;

    @Enumerated(EnumType.STRING)
    @Column(name = "payment_method", nullable = false, length = 10)
    private Method paymentMethod;

    @Column(name = "recipient_name", nullable = false, length = 150)
    private String recipientName;

    @Column(name = "recipient_phone", nullable = false, length = 20)
    private String recipientPhone;

    @Column(name = "shipping_address", nullable = false, columnDefinition = "TEXT")
    private String shippingAddress;

    @Column(nullable = false, precision = 15, scale = 2)
    private BigDecimal subtotal;

    @Column(name = "voucher_discount", nullable = false, precision = 15, scale = 2)
    private BigDecimal voucherDiscount = BigDecimal.ZERO;

    @Column(name = "shipping_fee", nullable = false, precision = 15, scale = 2)
    private BigDecimal shippingFee;

    @Column(name = "total_amount", nullable = false, precision = 15, scale = 2)
    private BigDecimal totalAmount;

    @Convert(converter = UtcInstantConverter.class)
    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    @Convert(converter = UtcInstantConverter.class)
    @Column(name = "placed_at")
    private Instant placedAt;

    @Convert(converter = UtcInstantConverter.class)
    @Column(name = "confirmed_at")
    private Instant confirmedAt;

    @Convert(converter = UtcInstantConverter.class)
    @Column(name = "delivered_at")
    private Instant deliveredAt;

    @Convert(converter = UtcInstantConverter.class)
    @Column(name = "canceled_at")
    private Instant canceledAt;

    @Column(name = "cancel_reason", columnDefinition = "TEXT")
    private String cancelReason;

    protected ShopOrder() {
    }

    public ShopOrder(Customer customer, Method paymentMethod, Instant placedAt) {
        this.customer = customer;
        this.paymentMethod = paymentMethod;
        this.createdAt = placedAt;
        this.placedAt = placedAt;
        this.status = paymentMethod == Method.VNPAY ? Status.PENDING_PAYMENT : Status.PENDING_CONFIRMATION;
    }

    public void setDeliveryInfo(String name, String phone, String address) {
        recipientName = name;
        recipientPhone = phone;
        shippingAddress = address;
    }

    public void setPricing(BigDecimal subtotal, Voucher voucher, BigDecimal discount, BigDecimal shippingFee) {
        this.subtotal = subtotal;
        this.voucher = voucher;
        this.voucherDiscount = discount;
        this.shippingFee = shippingFee;
        this.totalAmount = calculateTotal(subtotal, discount, shippingFee);
    }

    public static BigDecimal calculateTotal(BigDecimal subtotal, BigDecimal discount, BigDecimal shippingFee) {
        return subtotal.subtract(discount).add(shippingFee).max(BigDecimal.ZERO);
    }

    public Instant paymentDeadline() {
        return createdAt.plus(PAYMENT_WINDOW);
    }

    public boolean hasPendingCancellation() {
        return status == Status.PENDING_PAYMENT && cancelReason != null;
    }

    public boolean canRetryPayment() {
        return status == Status.PENDING_PAYMENT && cancelReason == null && Instant.now().isBefore(paymentDeadline());
    }

    public void confirm(Instant time) {
        status = Status.CONFIRMED;
        confirmedAt = time;
    }

    public void markShipped() {
        status = Status.SHIPPING;
    }

    public void markDelivered(Instant time) {
        status = Status.DELIVERED;
        deliveredAt = time;
    }

    public void cancel() {
        status = Status.CANCELED;
        canceledAt = Instant.now();
    }

    public void expirePayment() {
        status = Status.PAYMENT_EXPIRED;
    }

    public void setCancelReason(String reason) {
        cancelReason = reason;
    }

    public void setStaff(Staff staff) {
        this.staff = staff;
    }

    public Long getId() {
        return id;
    }

    public Customer getCustomer() {
        return customer;
    }

    public Staff getStaff() {
        return staff;
    }

    public Voucher getVoucher() {
        return voucher;
    }

    public Status getStatus() {
        return status;
    }

    public Method getPaymentMethod() {
        return paymentMethod;
    }

    public String getRecipientName() {
        return recipientName;
    }

    public String getRecipientPhone() {
        return recipientPhone;
    }

    public String getShippingAddress() {
        return shippingAddress;
    }

    public BigDecimal getSubtotal() {
        return subtotal;
    }

    public BigDecimal getVoucherDiscount() {
        return voucherDiscount;
    }

    public BigDecimal getShippingFee() {
        return shippingFee;
    }

    public BigDecimal getTotalAmount() {
        return totalAmount;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public Instant getPlacedAt() {
        return placedAt;
    }

    public Instant getConfirmedAt() {
        return confirmedAt;
    }

    public Instant getDeliveredAt() {
        return deliveredAt;
    }

    public Instant getCanceledAt() {
        return canceledAt;
    }

    public String getCancelReason() {
        return cancelReason;
    }
}
