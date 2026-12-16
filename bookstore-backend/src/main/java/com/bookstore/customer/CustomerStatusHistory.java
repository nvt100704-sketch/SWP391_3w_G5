package com.bookstore.customer;

import com.bookstore.staff.Admin;
import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "customer_status_history", indexes = @Index(name = "idx_customer_status_history_customer", columnList = "customer_id,changed_at"))
public class CustomerStatusHistory {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "change_id")
    private Long id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "customer_id", nullable = false)
    private Customer customer;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "admin_id", nullable = false)
    private Admin admin;
    @Column(name = "previous_status", nullable = false, length = 20)
    private String previousStatus;
    @Column(name = "status", nullable = false, length = 20)
    private String status;
    @Column(name = "reason", nullable = false, length = 500)
    private String reason;
    @Column(name = "changed_at", nullable = false)
    private Instant changedAt;
    protected CustomerStatusHistory() {}
    public CustomerStatusHistory(Customer customer, Admin admin, String previousStatus, String status, String reason) {
        this.customer = customer;
        this.admin = admin;
        this.previousStatus = previousStatus;
        this.status = status;
        this.reason = reason;
        this.changedAt = Instant.now().truncatedTo(java.time.temporal.ChronoUnit.MICROS);
    }
    public Long getId() { return id; }
    public Admin getAdmin() { return admin; }
    public String getPreviousStatus() { return previousStatus; }
    public String getStatus() { return status; }
    public String getReason() { return reason; }
    public Instant getChangedAt() { return changedAt; }
}
