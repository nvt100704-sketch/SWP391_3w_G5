package com.bookstore.inventory;

public record InventoryResponse(Long productId, String name, String status,
                                int onHandQuantity, int reservedQuantity, int availableQuantity) {
}
