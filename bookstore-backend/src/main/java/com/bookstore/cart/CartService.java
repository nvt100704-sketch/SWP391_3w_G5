package com.bookstore.cart;

import com.bookstore.common.exception.BusinessException;
import com.bookstore.customer.Customer;
import com.bookstore.customer.CustomerRepository;
import com.bookstore.inventory.Inventory;
import com.bookstore.inventory.InventoryRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Service
public class CartService {
    private final CustomerRepository customers;
    private final CartRepository carts;
    private final CartItemRepository items;
    private final InventoryRepository inventory;

    public CartService(CustomerRepository customers, CartRepository carts, CartItemRepository items, InventoryRepository inventory) {
        this.customers = customers;
        this.carts = carts;
        this.items = items;
        this.inventory = inventory;
    }

    @Transactional(readOnly = true)
    public List<CartItemResponse> view(String email) {
        Customer customer = requireCustomer(email);
        return carts.findByCustomerCustomerId(customer.getCustomerId()).map(cart -> {
            List<CartItem> cartItems = items.findByCartCartIdOrderByCartItemIdAsc(cart.getCartId());
            List<Long> ids = cartItems.stream().map(item -> item.getProduct().getProductId()).toList();
            Map<Long, Integer> stocks = inventory.findByProductIdIn(ids).stream().collect(Collectors.toMap(Inventory::getProductId, Inventory::getAvailableQuantity));
            return cartItems.stream().map(item -> {
                var product = item.getProduct();
                return new CartItemResponse(item.getCartItemId(), product.getProductId(), product.getName(), product.getImageUrl(),
                        product.getSellingPrice(), item.getQuantity(), stocks.getOrDefault(product.getProductId(), 0),
                        product.getStatus(), product.getDeletedAt() != null);
            }).toList();
        }).orElseGet(List::of);
    }

    @Transactional
    public void remove(String email, Long itemId) {
        Customer customer = customers.findForProfileUpdate(email)
                .orElseThrow(() -> new BusinessException("Không tìm thấy khách hàng", HttpStatus.NOT_FOUND));
        if (!"ACTIVE".equals(customer.getStatus())) throw new BusinessException("Tài khoản không hoạt động", HttpStatus.FORBIDDEN);
        CartItem item = items.findByCartItemIdAndCartCustomerCustomerId(itemId, customer.getCustomerId())
                .orElseThrow(() -> new BusinessException("Không tìm thấy sản phẩm trong giỏ hàng", HttpStatus.NOT_FOUND));
        items.delete(item);
    }

    private Customer requireCustomer(String email) {
        Customer customer = customers.findByEmailIgnoreCaseAndDeletedAtIsNull(email)
                .orElseThrow(() -> new BusinessException("Không tìm thấy khách hàng", HttpStatus.NOT_FOUND));
        if (!"ACTIVE".equals(customer.getStatus())) throw new BusinessException("Tài khoản không hoạt động", HttpStatus.FORBIDDEN);
        return customer;
    }
}
