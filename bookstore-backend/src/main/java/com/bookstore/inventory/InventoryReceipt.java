package com.bookstore.inventory;

import com.bookstore.staff.Admin;
import com.bookstore.staff.Staff;
import jakarta.persistence.*;
import org.hibernate.annotations.Check;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "inventory_receipts")
@Check(constraints = "(imported_by IS NULL) <> (imported_by_admin IS NULL)")
public class InventoryReceipt {
    enum Status { PENDING, APPROVED, PARTIALLY_APPROVED, REJECTED, CANCELLED }

    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "receipt_id")
    Long id;

    @ManyToOne(fetch = FetchType.LAZY) @JoinColumn(name = "imported_by")
    Staff staff;
    @ManyToOne(fetch = FetchType.LAZY) @JoinColumn(name = "imported_by_admin")
    Admin admin;
    @ManyToOne(fetch = FetchType.LAZY) @JoinColumn(name = "reviewed_by_admin")
    Admin reviewer;

    @Enumerated(EnumType.STRING) @Column(nullable = false, length = 24)
    Status status = Status.PENDING;
    @Column(length = 200)
    String supplierName;
    @Column(length = 100)
    String invoiceNumber;
    @Column(columnDefinition = "text")
    String note;
    @Column(nullable = false, updatable = false)
    LocalDateTime createdAt = LocalDateTime.now();
    LocalDateTime reviewedAt;
    LocalDateTime receivedAt;

    @OneToMany(mappedBy = "receipt", cascade = CascadeType.PERSIST)
    @OrderBy("id")
    List<InventoryReceiptItem> items = new ArrayList<>();
}
