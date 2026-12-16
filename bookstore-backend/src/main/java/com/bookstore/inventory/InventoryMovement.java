package com.bookstore.inventory;

import com.bookstore.order.OrderItem;
import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "inventory_movements", uniqueConstraints = {
        @UniqueConstraint(columnNames = "receipt_item_id"),
        @UniqueConstraint(columnNames = {"order_item_id", "movement_type"})})
public class InventoryMovement {
    public enum Type { OPENING, IMPORT, RESERVE, RELEASE, EXPORT }

    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "movement_id")
    Long id;
    @Column(nullable = false)
    Long productId;
    @ManyToOne(fetch = FetchType.LAZY) @JoinColumn(name = "receipt_item_id")
    InventoryReceiptItem receiptItem;
    @ManyToOne(fetch = FetchType.LAZY) @JoinColumn(name = "order_item_id")
    OrderItem orderItem;
    @Enumerated(EnumType.STRING) @Column(nullable = false, length = 20)
    Type movementType;
    int onHandChange;
    int reservedChange;
    int onHandAfter;
    int reservedAfter;
    @Column(nullable = false)
    LocalDateTime createdAt = LocalDateTime.now();

    protected InventoryMovement() {}

    public InventoryMovement(Inventory stock, Type type, int onHandChange, int reservedChange,
                             InventoryReceiptItem receiptItem, OrderItem orderItem) {
        this.productId = stock.getProductId();
        this.movementType = type;
        this.onHandChange = onHandChange;
        this.reservedChange = reservedChange;
        this.onHandAfter = stock.getOnHandQuantity();
        this.reservedAfter = stock.getReservedQuantity();
        this.receiptItem = receiptItem;
        this.orderItem = orderItem;
    }
}
