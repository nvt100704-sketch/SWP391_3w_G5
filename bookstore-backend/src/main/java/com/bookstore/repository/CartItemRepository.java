package com.bookstore.repository;
import com.bookstore.entity.CartItem;

import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface CartItemRepository extends JpaRepository<CartItem, Long> {
    long countByCartCustomerCustomerId(Long customerId);

    Optional<CartItem> findByCartCartIdAndProductProductId(Long cartId, Long productId);

    Optional<CartItem> findByCartItemIdAndCartCustomerCustomerId(Long cartItemId, Long customerId);

    @EntityGraph(attributePaths = "product")
    List<CartItem> findByCartCartIdOrderByCartItemIdAsc(Long cartId);

    List<CartItem> findByCartCustomerCustomerIdAndSelectedTrueOrderByProductProductIdAsc(Long customerId);
}
