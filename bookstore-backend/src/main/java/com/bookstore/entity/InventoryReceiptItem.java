package com.bookstore.entity;

import jakarta.persistence.*;
import org.hibernate.annotations.Check;

import java.math.BigDecimal;

@Entity
@Table(name = "inventory_receipt_items", uniqueConstraints = @UniqueConstraint(columnNames = {"receipt_id", "product_id"}))
@Check(constraints = "delivered_quantity > 0 and accepted_quantity between 0 and delivered_quantity and unit_cost > 0")
public class InventoryReceiptItem {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "receipt_item_id")
    public Long id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false) @JoinColumn(name = "receipt_id")
    public InventoryReceipt receipt;
    @ManyToOne(fetch = FetchType.LAZY, optional = false) @JoinColumn(name = "product_id")
    public Product product;
    @Column(nullable = false)
    public int deliveredQuantity;
    public Integer acceptedQuantity;
    @Column(precision = 15, scale = 2)
    public BigDecimal unitCost;
    @Column(length = 500)
    public String rejectionReason;
}
