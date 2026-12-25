package com.bookstore.service;

import com.bookstore.dto.request.CheckoutRequest;
import com.bookstore.dto.response.OrderResponse;
import com.bookstore.entity.CartItem;
import com.bookstore.entity.Category;
import com.bookstore.entity.Customer;
import com.bookstore.entity.OrderItem;
import com.bookstore.entity.Product;
import com.bookstore.entity.ShopOrder;
import com.bookstore.entity.Voucher;
import com.bookstore.exception.BusinessException;
import com.bookstore.repository.CartItemRepository;
import com.bookstore.repository.ProductRepository;
import com.bookstore.repository.VoucherRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

@Service
public class CheckoutService {

    private static final BigDecimal FREE_SHIPPING_THRESHOLD = BigDecimal.valueOf(200_000);
    private static final BigDecimal SHIPPING_FEE = BigDecimal.valueOf(30_000);
    private static final BigDecimal MAX_ORDER_TOTAL = new BigDecimal("9999999999999.99");

    private final CartItemRepository cartItemRepository;
    private final ProductRepository productRepository;
    private final VoucherRepository voucherRepository;
    private final VoucherService voucherService;
    private final OrderService orderService;
    private final OrderPaymentService paymentService;

    public CheckoutService(CartItemRepository cartItemRepository,
                           ProductRepository productRepository,
                           VoucherRepository voucherRepository,
                           VoucherService voucherService,
                           OrderService orderService,
                           OrderPaymentService paymentService) {
        this.cartItemRepository = cartItemRepository;
        this.productRepository = productRepository;
        this.voucherRepository = voucherRepository;
        this.voucherService = voucherService;
        this.orderService = orderService;
        this.paymentService = paymentService;
    }

    @Transactional(readOnly = true)
    public OrderResponse.Checkout checkout(String email, String voucherCode) {
        Long customerId = orderService.getCustomer(email).getCustomerId();
        List<CartItem> selected = cartItemRepository.findSelectedItems(customerId);
        List<OrderResponse.Line> items = new ArrayList<>();
        BigDecimal subtotal = BigDecimal.ZERO;

        for (CartItem item : selected) {
            Product product = item.getProduct();
            BigDecimal price = product.getSellingPrice();
            subtotal = subtotal.add(price.multiply(BigDecimal.valueOf(item.getQuantity())));
            items.add(new OrderResponse.Line(
                    product.getProductId(), product.getName(), item.getQuantity(), price, product.getImageUrl()
            ));
        }

        Voucher voucher = null;
        BigDecimal discount = BigDecimal.ZERO;
        if (!items.isEmpty() && voucherCode != null && !voucherCode.isBlank()) {
            String code = voucherCode.trim().toUpperCase(Locale.ROOT);
            voucher = voucherRepository.findByCodeIgnoreCaseAndDeletedAtIsNull(code).orElse(null);
        }
        if (voucher != null) {
            try {
                discount = voucherService.discountForCustomer(voucher, customerId, subtotal);
            } catch (BusinessException invalidVoucher) {
                voucher = null;
            }
        }

        String appliedCode = voucher == null ? null : voucher.getCode();
        BigDecimal shipping = items.isEmpty() ? BigDecimal.ZERO : shippingFee(subtotal);
        BigDecimal total = ShopOrder.calculateTotal(subtotal, discount, shipping);
        return new OrderResponse.Checkout(items, subtotal, appliedCode, discount, shipping, total);
    }

    @Transactional
    public OrderResponse.Placed place(String email, CheckoutRequest request, String clientIp) {
        Customer customer = orderService.lockCustomerForCheckout(email);
        ShopOrder.Method method = ShopOrder.Method.valueOf(request.paymentMethod());
        if (method == ShopOrder.Method.VNPAY) {
            paymentService.requireVnpay();
        }

        List<CartItem> selected = cartItemRepository.findSelectedItems(customer.getCustomerId());
        checkSelectedItems(selected, request.selectedItems());

        Instant placedAt = Instant.now().truncatedTo(ChronoUnit.SECONDS);
        ShopOrder order = new ShopOrder(customer, method, placedAt);
        order.setDeliveryInfo(request.recipientName().strip(), request.recipientPhone().strip(),
                request.shippingAddress().strip());

        List<OrderItem> items = createOrderItems(order, selected);
        calculatePricing(order, items, request.voucherCode());
        checkTotal(order, request.expectedTotal());

        orderService.saveAndReserveStock(order, items);
        OrderResponse.Placed result = paymentService.createPayment(order, clientIp);
        cartItemRepository.deleteAll(selected);
        return result;
    }

    private void checkSelectedItems(List<CartItem> selected, List<CheckoutRequest.Selection> requested) {
        if (selected.isEmpty()) {
            throw new BusinessException("Vui lòng chọn sản phẩm trong giỏ hàng.", HttpStatus.CONFLICT);
        }
        if (selected.size() != requested.size()) {
            throw cartChanged();
        }

        Map<Long, Integer> quantities = new HashMap<>();
        for (CheckoutRequest.Selection item : requested) {
            if (quantities.containsKey(item.productId())) {
                throw cartChanged();
            }
            quantities.put(item.productId(), item.quantity());
        }

        for (CartItem item : selected) {
            Long productId = item.getProduct().getProductId();
            if (!item.getQuantity().equals(quantities.get(productId))) {
                throw cartChanged();
            }
        }
    }

    private List<OrderItem> createOrderItems(ShopOrder order, List<CartItem> selected) {
        List<OrderItem> items = new ArrayList<>();
        for (CartItem item : selected) {
            Long productId = item.getProduct().getProductId();
            Product product = productRepository.findForUpdate(productId)
                    .orElseThrow(() -> new BusinessException(
                            "Giỏ hàng chứa sản phẩm đã ngừng bán.", HttpStatus.CONFLICT));

            Category category = product.getCategory();
            boolean activeCategory = category != null && category.getDeletedAt() == null
                    && "ACTIVE".equals(category.getStatus());
            if (!"ACTIVE".equals(product.getStatus()) || !activeCategory) {
                throw new BusinessException(product.getName() + " hiện không được bán.", HttpStatus.CONFLICT);
            }
            items.add(new OrderItem(order, product, item.getQuantity()));
        }
        return items;
    }

    private void calculatePricing(ShopOrder order, List<OrderItem> items, String code) {
        BigDecimal subtotal = BigDecimal.ZERO;
        for (OrderItem item : items) {
            BigDecimal lineTotal = item.getUnitPrice().multiply(BigDecimal.valueOf(item.getQuantity()));
            subtotal = subtotal.add(lineTotal);
        }

        Voucher voucher = null;
        BigDecimal discount = BigDecimal.ZERO;
        if (code != null && !code.isBlank()) {
            String normalizedCode = code.trim().toUpperCase(Locale.ROOT);
            voucher = voucherRepository.findForUpdateByCode(normalizedCode)
                    .orElseThrow(() -> new BusinessException("Mã giảm giá không tồn tại", HttpStatus.BAD_REQUEST));
            discount = voucherService.discountForCustomer(voucher, order.getCustomer().getCustomerId(), subtotal);
        }

        order.setPricing(subtotal, voucher, discount, shippingFee(subtotal));
    }

    private BigDecimal shippingFee(BigDecimal subtotal) {
        if (subtotal.compareTo(FREE_SHIPPING_THRESHOLD) >= 0) {
            return BigDecimal.ZERO;
        }
        return SHIPPING_FEE;
    }

    private void checkTotal(ShopOrder order, BigDecimal expectedTotal) {
        BigDecimal total = order.getTotalAmount();
        if (total.compareTo(expectedTotal) != 0) {
            throw new BusinessException("Giá trị giỏ hàng hoặc mã giảm giá đã thay đổi. Vui lòng tải lại trang thanh toán.",
                    HttpStatus.CONFLICT);
        }

        boolean online = order.getPaymentMethod() == ShopOrder.Method.VNPAY;
        if (online && total.signum() <= 0) {
            throw new BusinessException("Đơn hàng 0₫ vui lòng chọn thanh toán khi nhận hàng (COD).", HttpStatus.BAD_REQUEST);
        }
        if (total.compareTo(MAX_ORDER_TOTAL) > 0 || (online && VnpayGateway.amount(total).length() > 12)) {
            throw new BusinessException("Tổng thanh toán vượt giới hạn cho phép.");
        }
    }

    private BusinessException cartChanged() {
        return new BusinessException("Giỏ hàng đã thay đổi. Vui lòng tải lại trang thanh toán.", HttpStatus.CONFLICT);
    }
}
