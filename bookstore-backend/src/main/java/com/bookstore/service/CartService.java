package com.bookstore.service;
import com.bookstore.dto.request.AddCartItemRequest;
import com.bookstore.dto.request.SelectCartItemRequest;
import com.bookstore.dto.request.UpdateCartItemRequest;
import com.bookstore.dto.response.CartItemResponse;
import com.bookstore.dto.response.CartResponse;
import com.bookstore.entity.Cart;
import com.bookstore.entity.CartItem;
import com.bookstore.repository.CartItemRepository;
import com.bookstore.repository.CartRepository;

import com.bookstore.exception.BusinessException;
import com.bookstore.entity.Customer;
import com.bookstore.repository.CustomerRepository;
import com.bookstore.entity.Inventory;
import com.bookstore.repository.InventoryRepository;
import com.bookstore.repository.ProductRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.util.List;
import java.util.ArrayList;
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
    public long count(String email) {
        return customers.findByEmailIgnoreCaseAndDeletedAtIsNull(email)
                .filter(customer -> "ACTIVE".equals(customer.getStatus()))
                .map(customer -> items.countByCartCustomerCustomerId(customer.getCustomerId()))
                .orElse(0L);
    }

    @Transactional
    public CartResponse view(String email) {
        return loadCart(email, null);
    }

    @Transactional
    public CartResponse selectAll(String email, SelectCartItemRequest request) {
        return loadCart(email, request.selected());
    }

    private CartResponse loadCart(String email, Boolean selectAll) {
        Customer customer = requireCustomerForUpdate(email);
        return carts.findByCustomerCustomerId(customer.getCustomerId()).map(cart -> {
            List<CartItem> cartItems = items.findByCartCartIdOrderByCartItemIdAsc(cart.getCartId());
            List<Long> ids = cartItems.stream().map(item -> item.getProduct().getProductId()).toList();
            Map<Long, Integer> stocks = inventory.findByProductIdIn(ids).stream().collect(Collectors.toMap(Inventory::getProductId, Inventory::getAvailableQuantity));
            List<String> notices = new ArrayList<>();
            List<CartItemResponse> response = cartItems.stream().map(item -> {
                var product = item.getProduct();
                int available = stocks.getOrDefault(product.getProductId(), 0);
                if (available > 0 && item.getQuantity() > available) {
                    item.setQuantity(available);
                    notices.add(product.getName() + ": số lượng đã điều chỉnh theo tồn kho (" + available + ").");
                }
                boolean unavailable = available <= 0 || product.getDeletedAt() != null || !"ACTIVE".equals(product.getStatus());
                if (unavailable && Boolean.TRUE.equals(item.getSelected())) {
                    item.setSelected(false);
                    notices.add(product.getName() + ": hiện không thể chọn mua.");
                }
                if (selectAll != null) item.setSelected(selectAll && !unavailable);
                return new CartItemResponse(item.getCartItemId(), product.getProductId(), product.getName(), product.getImageUrl(),
                        product.getSellingPrice(), item.getQuantity(), available, product.getStatus(), product.getDeletedAt() != null,
                        Boolean.TRUE.equals(item.getSelected()));
            }).toList();
            return new CartResponse(response, notices);
        }).orElseGet(() -> new CartResponse(List.of(), List.of()));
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
    public void updateQuantity(String email, Long itemId, UpdateCartItemRequest request) {
        Customer customer = requireCustomerForUpdate(email);
        CartItem item = requireItem(itemId, customer);
        int available = inventory.findById(item.getProduct().getProductId()).map(Inventory::getAvailableQuantity).orElse(0);
        int quantity = request.quantity().intValueExact();
        if (item.getProduct().getDeletedAt() != null || !"ACTIVE".equals(item.getProduct().getStatus()) || quantity > available)
            throw new BusinessException("Số lượng yêu cầu không có sẵn. Tồn khả dụng: " + available);
        item.setQuantity(quantity);
    }

    @Transactional
    public void select(String email, Long itemId, SelectCartItemRequest request) {
        Customer customer = requireCustomerForUpdate(email);
        CartItem item = requireItem(itemId, customer);
        if (request.selected()) {
            int available = inventory.findById(item.getProduct().getProductId()).map(Inventory::getAvailableQuantity).orElse(0);
            if (item.getProduct().getDeletedAt() != null || !"ACTIVE".equals(item.getProduct().getStatus()) || item.getQuantity() > available)
                throw new BusinessException("Sản phẩm không còn đủ hàng để chọn mua");
        }
        item.setSelected(request.selected());
    }

    private CartItem requireItem(Long itemId, Customer customer) {
        return items.findByCartItemIdAndCartCustomerCustomerId(itemId, customer.getCustomerId())
                .orElseThrow(() -> new BusinessException("Không tìm thấy sản phẩm trong giỏ hàng", HttpStatus.NOT_FOUND));
    }

    private Customer requireCustomerForUpdate(String email) {
        Customer customer = customers.findForProfileUpdate(email)
                .orElseThrow(() -> new BusinessException("Không tìm thấy khách hàng", HttpStatus.NOT_FOUND));
        if (!"ACTIVE".equals(customer.getStatus())) throw new BusinessException("Tài khoản không hoạt động", HttpStatus.FORBIDDEN);
        return customer;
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

}
