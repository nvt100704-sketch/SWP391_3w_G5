package com.bookstore.repository;

import com.bookstore.entity.OrderItem;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.List;

public interface OrderItemRepository extends JpaRepository<OrderItem, Long> {

    @Query("select item from OrderItem item where item.order.id = :orderId order by item.product.productId")
    List<OrderItem> findItemsByOrderId(Long orderId);
}
