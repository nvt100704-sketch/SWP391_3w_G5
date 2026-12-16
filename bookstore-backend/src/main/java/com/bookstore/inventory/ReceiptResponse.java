package com.bookstore.inventory;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

public record ReceiptResponse(Long id, String creator, String reviewer, boolean canCancel,
                              InventoryReceipt.Status status, LocalDateTime createdAt, LocalDateTime reviewedAt,
                              String supplierName, String invoiceNumber, String note,
                              BigDecimal expectedTotal, BigDecimal acceptedTotal, List<Line> items) {
    public record Line(Long productId, String name, int deliveredQuantity, Integer acceptedQuantity,
                       BigDecimal unitCost, String rejectionReason) {}

    static ReceiptResponse from(InventoryReceipt r, String email, boolean admin, boolean detail) {
        String creator = r.admin != null ? r.admin.getEmail() : r.staff.getEmail();
        boolean owner = admin == (r.admin != null) && creator.equalsIgnoreCase(email);
        BigDecimal expected = BigDecimal.ZERO;
        BigDecimal accepted = BigDecimal.ZERO;
        for (var line : r.items) {
            if (line.unitCost == null) {
                expected = null;
                accepted = null;
                break;
            }
            expected = expected.add(line.unitCost.multiply(BigDecimal.valueOf(line.deliveredQuantity)));
            if (line.acceptedQuantity == null) accepted = null;
            else if (accepted != null) accepted = accepted.add(line.unitCost.multiply(BigDecimal.valueOf(line.acceptedQuantity)));
        }
        var items = detail ? r.items.stream().map(i -> new Line(i.product.getProductId(), i.product.getName(),
                i.deliveredQuantity, i.acceptedQuantity, i.unitCost, i.rejectionReason)).toList() : List.<Line>of();
        return new ReceiptResponse(r.id, creator, r.reviewer == null ? null : r.reviewer.getEmail(),
                owner && r.status == InventoryReceipt.Status.PENDING, r.status, r.createdAt, r.reviewedAt,
                r.supplierName, r.invoiceNumber, r.note, expected, accepted, items);
    }
}
