package com.bookstore.inventory;

import org.springframework.data.jpa.repository.JpaRepository;

public interface InventoryReceiptRepository extends JpaRepository<InventoryReceipt, Long> {
}
