package com.bookstore.dto.response;
import com.bookstore.entity.InventoryMovement;
import com.bookstore.repository.InventoryMovementRepository;

import java.time.LocalDateTime;

public record MovementResponse(
        Long id,
        Long productId,
        String name,
        Long receiptId,
        Long orderId,
        String orderCode,
        InventoryMovement.Type movementType,
        int onHandChange,
        int reservedChange,
        int onHandAfter,
        int reservedAfter,
        LocalDateTime createdAt
) {
    public static MovementResponse from(InventoryMovementRepository.Entry entry) {
        return new MovementResponse(
                entry.getId(),
                entry.getProductId(),
                entry.getName(),
                entry.getReceiptId(),
                entry.getOrderId(),
                entry.getOrderCode(),
                entry.getMovementType(),
                entry.getOnHandChange(),
                entry.getReservedChange(),
                entry.getOnHandAfter(),
                entry.getReservedAfter(),
                entry.getCreatedAt()
        );
    }
}