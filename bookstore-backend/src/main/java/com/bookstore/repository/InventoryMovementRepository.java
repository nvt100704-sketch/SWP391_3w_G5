package com.bookstore.repository;
import com.bookstore.entity.InventoryMovement;

import com.bookstore.util.PublicRecordCode;
import com.fasterxml.jackson.annotation.JsonProperty;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import java.time.LocalDateTime;

public interface InventoryMovementRepository extends JpaRepository<InventoryMovement, Long> {
    interface Entry {
        Long getId();
        Long getProductId();
        String getName();
        Long getReceiptId();
        Long getOrderId();
        @JsonProperty("orderCode")
        default String getOrderCode() {
            Long id = getOrderId();
            return id == null ? null : PublicRecordCode.order(id);
        }
        InventoryMovement.Type getMovementType();
        int getOnHandChange();
        int getReservedChange();
        int getOnHandAfter();
        int getReservedAfter();
        LocalDateTime getCreatedAt();
    }

    @Query("""
        select m.id as id, m.productId as productId, p.name as name,
               case when :admin = true then ri.receipt.id else null end as receiptId,
               case when :admin = true then oi.order.id else null end as orderId,
               m.movementType as movementType,
               m.onHandChange as onHandChange, m.reservedChange as reservedChange,
               m.onHandAfter as onHandAfter, m.reservedAfter as reservedAfter, m.createdAt as createdAt
        from InventoryMovement m join Product p on p.productId=m.productId
        left join m.receiptItem ri left join m.orderItem oi
        where (locate(lower(:keyword),lower(p.name)) > 0 or cast(m.productId as string)=:keyword)
          and (:type is null or m.movementType=:type)
          and (:receiptId is null or ri.receipt.id=:receiptId)
          and (:orderId is null or oi.order.id=:orderId)
          and m.createdAt >= :start and m.createdAt < :end
        order by m.id desc
        """)
    Page<Entry> history(boolean admin, String keyword, InventoryMovement.Type type, Long receiptId, Long orderId,
                        LocalDateTime start, LocalDateTime end, Pageable pageable);
}
