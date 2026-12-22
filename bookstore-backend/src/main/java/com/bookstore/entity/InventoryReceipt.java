package com.bookstore.entity;

import jakarta.persistence.*;
import org.hibernate.annotations.Check;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "inventory_receipts")
@Check(constraints = "(imported_by IS NULL) <> (imported_by_admin IS NULL)")
public class InventoryReceipt {
    public enum Status { PENDING, APPROVED, PARTIALLY_APPROVED, REJECTED, CANCELLED }

    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "receipt_id")
    public Long id;

    @ManyToOne(fetch = FetchType.LAZY) @JoinColumn(name = "imported_by")
    public Staff staff;
    @ManyToOne(fetch = FetchType.LAZY) @JoinColumn(name = "imported_by_admin")
    public Admin admin;
    @ManyToOne(fetch = FetchType.LAZY) @JoinColumn(name = "reviewed_by_admin")
    public Admin reviewer;

    @Enumerated(EnumType.STRING) @Column(nullable = false, length = 24)
    public Status status = Status.PENDING;
    @Column(columnDefinition = "text")
    public String note;
    @Column(nullable = false, updatable = false)
    public LocalDateTime createdAt = LocalDateTime.now();
    public LocalDateTime reviewedAt;
    public LocalDateTime receivedAt;

    @OneToMany(mappedBy = "receipt", cascade = CascadeType.PERSIST)
    @OrderBy("id")
    public List<InventoryReceiptItem> items = new ArrayList<>();
}
