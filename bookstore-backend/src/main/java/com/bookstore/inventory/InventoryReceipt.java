package com.bookstore.inventory;

import com.bookstore.staff.Admin;
import com.bookstore.staff.Staff;
import jakarta.persistence.*;
import org.hibernate.annotations.Check;
import java.time.LocalDateTime;

@Entity
@Table(name = "inventory_receipts")
@Check(constraints = "(imported_by IS NULL) <> (imported_by_admin IS NULL)")
public class InventoryReceipt {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "receipt_id")
    private Long receiptId;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "product_id", nullable = false)
    private Inventory inventory;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "imported_by")
    private Staff staff;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "imported_by_admin")
    private Admin admin;

    @Column(name = "quantity", nullable = false)
    private Integer quantity;

    @Column(name = "note", columnDefinition = "TEXT")
    private String note;

    @Column(name = "received_at", nullable = false, updatable = false)
    private LocalDateTime receivedAt;

    public InventoryReceipt() {}

    public InventoryReceipt(Inventory inventory, Staff staff, Admin admin, int quantity, String note) {
        this.inventory = inventory;
        this.staff = staff;
        this.admin = admin;
        this.quantity = quantity;
        this.note = note;
        this.receivedAt = LocalDateTime.now();
    }
}
