package com.bookstore.cart;

import com.bookstore.common.exception.BusinessException;
import com.bookstore.customer.Customer;
import com.bookstore.customer.CustomerRepository;
import com.bookstore.inventory.Inventory;
import com.bookstore.inventory.InventoryRepository;
import com.bookstore.product.ProductRepository;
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
    private final ProductRepository products;

    public CartService(CustomerRepository customers, CartRepository carts, CartItemRepository items, InventoryRepository inventory, ProductRepository products) {
        this.customers = customers;
        this.carts = carts;
        this.items = items;
        this.inventory = inventory;
        this.products = products;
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
    public void add(String email, AddCartItemRequest request) {
        Customer customer = customers.findForProfileUpdate(email)
                .orElseThrow(() -> new BusinessException("Không tìm thấy khách hàng", HttpStatus.NOT_FOUND));
        if (!"ACTIVE".equals(customer.getStatus())) throw new BusinessException("Tài khoản không hoạt động", HttpStatus.FORBIDDEN);
        var product = products.findByProductIdAndDeletedAtIsNull(request.productId())
                .orElseThrow(() -> new BusinessException("Không tìm thấy sản phẩm", HttpStatus.NOT_FOUND));
        int available = inventory.findById(product.getProductId()).map(Inventory::getAvailableQuantity).orElse(0);
        if (!"ACTIVE".equals(product.getStatus()) || available <= 0) throw new BusinessException("Sản phẩm hiện không có sẵn");
        Cart cart = carts.findByCustomerCustomerId(customer.getCustomerId()).orElseGet(() -> {
            Cart created = new Cart();
            created.setCustomer(customer);
            return carts.save(created);
        });
        CartItem item = items.findByCartCartIdAndProductProductId(cart.getCartId(), product.getProductId()).orElseGet(() -> {
            CartItem created = new CartItem();
            created.setCart(cart);
            created.setProduct(product);
            created.setQuantity(0);
            return created;
        });
        long quantity = (long) item.getQuantity() + request.quantity().intValueExact();
        if (quantity > available) throw new BusinessException("Số lượng yêu cầu không có sẵn. Tồn khả dụng: " + available);
        item.setQuantity((int) quantity);
        items.save(item);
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
