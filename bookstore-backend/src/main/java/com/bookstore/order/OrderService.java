package com.bookstore.order;

import com.bookstore.cart.CartItem;
import com.bookstore.cart.CartItemRepository;
import com.bookstore.common.exception.BusinessException;
import com.bookstore.customer.Customer;
import com.bookstore.customer.CustomerRepository;
import com.bookstore.inventory.Inventory;
import com.bookstore.inventory.InventoryRepository;
import com.bookstore.product.ProductRepository;
import com.bookstore.order.ShopOrder.Status;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.*;
import java.util.stream.Collectors;

@Service
public class OrderService {
    private static final Logger log = LoggerFactory.getLogger(OrderService.class);
    private static final BigDecimal FREE_SHIPPING_THRESHOLD = BigDecimal.valueOf(200_000);
    private static final BigDecimal SHIPPING_FEE = BigDecimal.valueOf(30_000);
    private static final BigDecimal MAX_ORDER_TOTAL = new BigDecimal("9999999999999.99");
    static final Duration PAYMENT_WINDOW = Duration.ofMinutes(10);
    private static final Set<Status> OPEN_STATUSES = Set.of(Status.PENDING_PAYMENT, Status.PENDING_CONFIRMATION);
    private static final Set<String> FAILED_GATEWAY_CODES = Set.of("09", "10", "11", "12", "13", "24", "51", "65", "75", "79");

    private final CustomerRepository customers;
    private final CartItemRepository cartItems;
    private final ProductRepository products;
    private final InventoryRepository inventory;
    private final OrderRepository orders;
    private final OrderItemRepository lines;
    private final OrderPaymentRepository payments;
    private final VnpayGateway gateway;

    public OrderService(CustomerRepository customers, CartItemRepository cartItems, ProductRepository products,
                        InventoryRepository inventory, OrderRepository orders, OrderItemRepository lines,
                        OrderPaymentRepository payments, VnpayGateway gateway) {
        this.customers = customers;
        this.cartItems = cartItems;
        this.products = products;
        this.inventory = inventory;
        this.orders = orders;
        this.lines = lines;
        this.payments = payments;
        this.gateway = gateway;
    }

    @Transactional(readOnly = true)
    public OrderResponse.Checkout checkout(String email) {
        var selected = selection(customer(email, false).getCustomerId());
        return quote(selected.stream().map(item -> new OrderResponse.Line(
                item.getProduct().getProductId(), item.getProduct().getName(),
                item.getQuantity(), item.getProduct().getSellingPrice())).toList());
    }

    @Transactional
    public OrderResponse.Placed place(String email, CheckoutRequest request, String ip) {
        Customer customer = customer(email, true);
        Long customerId = customer.getCustomerId();
        if (orders.existsByCustomerCustomerIdAndStatusIn(customerId, OPEN_STATUSES)) {
            throw conflict("Bạn đang có đơn chờ thanh toán hoặc chờ xác nhận. Vui lòng xử lý đơn đó trước.");
        }

        ShopOrder order = new ShopOrder();
        order.customer = customer;
        order.paymentMethod = ShopOrder.Method.valueOf(request.paymentMethod());
        boolean online = order.paymentMethod == ShopOrder.Method.VNPAY;
        if (online) gateway.requireConfigured();
        order.status = online ? Status.PENDING_PAYMENT : Status.PENDING_CONFIRMATION;
        order.createdAt = Instant.now().truncatedTo(ChronoUnit.SECONDS);
        order.placedAt = order.createdAt;
        order.recipientName = request.recipientName().strip();
        order.recipientPhone = request.recipientPhone().strip();
        order.shippingAddress = request.shippingAddress().strip();

        var selected = selection(customerId);
        verifySelection(selected, request.selectedItems());
        var orderLines = new ArrayList<OrderItem>();
        for (CartItem item : selected) {
            Long productId = item.getProduct().getProductId();
            var product = products.findForUpdate(productId)
                    .orElseThrow(() -> conflict("Giỏ hàng chứa sản phẩm đã ngừng bán."));
            if (!"ACTIVE".equals(product.getStatus())) throw conflict(product.getName() + " hiện không được bán.");
            Inventory stock = lockStock(productId);
            if (stock.getAvailableQuantity() < item.getQuantity()) {
                throw conflict("Sản phẩm " + product.getName() + " không đủ tồn kho.");
            }
            stock.setReservedQuantity(stock.getReservedQuantity() + item.getQuantity());
            orderLines.add(new OrderItem(order, product, item.getQuantity()));
        }

        var quote = quote(orderLines.stream().map(this::toLine).toList());
        order.subtotal = quote.subtotal();
        order.shippingFee = quote.shippingFee();
        order.totalAmount = quote.totalAmount();
        if (order.totalAmount.compareTo(request.expectedTotal()) != 0) {
            throw conflict("Giá trị giỏ hàng đã thay đổi. Vui lòng tải lại trang thanh toán.");
        }
        if (order.totalAmount.compareTo(MAX_ORDER_TOTAL) > 0
                || (online && VnpayGateway.amount(order.totalAmount).length() > 12)) {
            throw new BusinessException("Tổng thanh toán vượt giới hạn cho phép.");
        }

        orders.save(order);
        lines.saveAll(orderLines);
        var payment = new OrderPayment(order, online ? newReference() : null, order.createdAt);
        payments.save(payment);
        cartItems.deleteAll(selected);
        return new OrderResponse.Placed(order.id,
                online ? gateway.paymentUrl(order.id, payment, expiresAt(order), ip) : null);
    }

    @Transactional(readOnly = true)
    public OrderResponse.History history(String email, int page) {
        Long customerId = customer(email, false).getCustomerId();
        var ordersPage = orders.findByCustomerCustomerId(customerId,
                PageRequest.of(Math.max(0, Math.min(page, 100_000)), 10, Sort.by(Sort.Direction.DESC, "createdAt", "id")));
        return new OrderResponse.History(ordersPage.map(this::summary).getContent(),
                ordersPage.getNumber(), ordersPage.getTotalPages());
    }

    @Transactional(readOnly = true)
    public OrderResponse.Detail detail(String email, Long id) {
        return toDetail(orders.findByIdAndCustomerCustomerId(id, customer(email, false).getCustomerId())
                .orElseThrow(this::notFound));
    }

    @Transactional
    public OrderResponse.Detail cancel(String email, Long id, String reason) {
        ShopOrder order = lockOwnedOrder(id, customer(email, false).getCustomerId());
        String disabled = cancelDisabledReason(order);
        if (disabled != null) throw conflict(disabled);
        OrderPayment payment = payments.findFirstByOrderIdOrderByIdDesc(id).orElse(null);
        if (payment != null && payment.status == OrderPayment.Status.PAID) {
            throw conflict("Đơn hàng đã được thanh toán.");
        }

        if (reason != null && !reason.isBlank()) order.cancelReason = reason.strip();
        completeCancellation(order);
        if (payment != null && payment.status == OrderPayment.Status.PENDING) {
            payment.status = OrderPayment.Status.FAILED;
        }
        return toDetail(order);
    }

    @Transactional
    public OrderResponse.Placed retryPayment(String email, Long id, String ip) {
        ShopOrder order = lockOwnedOrder(id, customer(email, false).getCustomerId());
        if (!canRetryPayment(order)) throw conflict("Đơn hàng đã hết hạn hoặc không còn chờ thanh toán.");
        gateway.requireConfigured();
        var payment = payments.findFirstByOrderIdOrderByIdDesc(id)
                .filter(attempt -> attempt.status == OrderPayment.Status.PENDING)
                .orElseGet(() -> payments.save(new OrderPayment(order, newReference(), Instant.now().truncatedTo(ChronoUnit.SECONDS))));
        return new OrderResponse.Placed(id, gateway.paymentUrl(id, payment, expiresAt(order), ip));
    }

    @Transactional(readOnly = true)
    public Long findReturnedOrder(Map<String, String> params) {
        if (!gateway.validCallback(params) || params.get("vnp_TxnRef") == null) return null;
        return payments.findOrderIdByMerchantRef(params.get("vnp_TxnRef")).orElse(null);
    }

    @Transactional
    public VnpayNotification acknowledge(Map<String, String> params) {
        if (!gateway.validCallback(params)) return new VnpayNotification("97", "Invalid checksum");
        String reference = params.get("vnp_TxnRef");
        Long orderId = reference == null ? null : payments.findOrderIdByMerchantRef(reference).orElse(null);
        if (orderId == null) return new VnpayNotification("01", "Order not found");
        ShopOrder order = orders.findForUpdate(orderId).orElseThrow(this::notFound);
        var payment = payments.findByMerchantRef(reference).orElseThrow(this::notFound);
        if (!VnpayGateway.amount(payment.amount).equals(params.get("vnp_Amount"))) {
            return new VnpayNotification("04", "Invalid amount");
        }
        if (payment.status == OrderPayment.Status.PAID) {
            return new VnpayNotification("02", "Already processed");
        }

        String responseCode = params.getOrDefault("vnp_ResponseCode", "");
        String transactionStatus = params.getOrDefault("vnp_TransactionStatus", "");
        String transaction = params.getOrDefault("vnp_TransactionNo", "");
        if ("00".equals(responseCode) && "00".equals(transactionStatus)) {
            if (!transaction.matches("[0-9]{1,100}")) {
                return new VnpayNotification("99", "Invalid transaction number");
            }
            if (order.status == Status.CANCELED) {
                recordPaid(payment, transaction);
                log.warn("VNPay payment recorded after cancellation for order {} (transaction {})", orderId, transaction);
            } else if (order.status == Status.PENDING_PAYMENT) {
                confirmPaid(order, payment, transaction);
            } else {
                log.error("Verified VNPay payment needs reconciliation for order {}", orderId);
                return new VnpayNotification("99", "Payment needs reconciliation");
            }
        } else if (FAILED_GATEWAY_CODES.contains(responseCode) || "02".equals(transactionStatus)) {
            if (payment.status != OrderPayment.Status.PENDING) return new VnpayNotification("02", "Already processed");
            payment.gatewayResponseCode = responseCode;
            payment.status = OrderPayment.Status.FAILED;
            if (cancellationPending(order)) completeCancellation(order);
        } else {
            return new VnpayNotification("99", "Transaction not final");
        }
        return new VnpayNotification("00", "Confirm success");
    }

    @Transactional(readOnly = true)
    public List<Long> expiredIds() {
        return orders.findExpiredIds(Status.PENDING_PAYMENT, Instant.now().minus(PAYMENT_WINDOW), PageRequest.of(0, 32));
    }

    @Transactional(readOnly = true)
    public Optional<VnpayGateway.Query> pendingAttempt(Long orderId) {
        return payments.findFirstByOrderIdOrderByIdDesc(orderId)
                .filter(p -> p.status == OrderPayment.Status.PENDING)
                .map(p -> new VnpayGateway.Query(p.merchantRef, p.amount, p.createdAt));
    }

    @Transactional
    public void applyExpiry(Long orderId, String checkedReference, VnpayGateway.Result result) {
        ShopOrder order = orders.findForUpdate(orderId).orElseThrow(this::notFound);
        if (order.status != Status.PENDING_PAYMENT || Instant.now().isBefore(expiresAt(order))) return;
        var pending = payments.findFirstByOrderIdOrderByIdDesc(orderId)
                .filter(p -> p.status == OrderPayment.Status.PENDING).orElse(null);
        if (pending != null && !Objects.equals(pending.merchantRef, checkedReference)) return;
        if (pending != null && result.outcome() == VnpayGateway.Outcome.PAID) {
            confirmPaid(order, pending, result.transactionRef());
            return;
        }
        if (pending != null && result.outcome() != VnpayGateway.Outcome.UNPAID) return;

        if (pending != null) pending.status = OrderPayment.Status.EXPIRED;
        if (cancellationPending(order)) {
            completeCancellation(order);
        } else {
            changeReservedStock(order.id, false);
            order.status = Status.PAYMENT_EXPIRED;
        }
    }

    // Call from the staff order transaction when a confirmed order is handed to the carrier.
    @Transactional
    public void markShipped(Long orderId) {
        ShopOrder order = orders.findForUpdate(orderId).orElseThrow(this::notFound);
        if (order.status != Status.CONFIRMED) throw conflict("Chỉ đơn đã xác nhận mới được chuyển sang vận chuyển.");
        changeReservedStock(orderId, true);
        order.status = Status.SHIPPING;
    }

    private void changeReservedStock(Long orderId, boolean ship) {
        for (OrderItem line : lines.findByOrderIdOrderByProductProductIdAsc(orderId)) {
            Inventory stock = lockStock(line.product.getProductId());
            if (stock.getReservedQuantity() < line.quantity || (ship && stock.getOnHandQuantity() < line.quantity)) {
                throw conflict("Dữ liệu tồn kho của đơn hàng không nhất quán.");
            }
            stock.setReservedQuantity(stock.getReservedQuantity() - line.quantity);
            if (ship) stock.setOnHandQuantity(stock.getOnHandQuantity() - line.quantity);
        }
    }

    private Inventory lockStock(Long productId) {
        return inventory.findForUpdate(productId)
                .orElseThrow(() -> conflict("Sản phẩm chưa có dữ liệu tồn kho."));
    }

    private void completeCancellation(ShopOrder order) {
        changeReservedStock(order.id, false);
        order.status = Status.CANCELED;
        order.canceledAt = Instant.now();
    }

    private void confirmPaid(ShopOrder order, OrderPayment payment, String transaction) {
        recordPaid(payment, transaction);
        order.status = Status.CONFIRMED;
        order.confirmedAt = payment.paidAt;
        order.cancelReason = null;
    }

    private void recordPaid(OrderPayment payment, String transaction) {
        payment.status = OrderPayment.Status.PAID;
        payment.gatewayTxnRef = transaction;
        payment.gatewayResponseCode = "00";
        payment.paidAt = Instant.now();
    }

    private ShopOrder lockOwnedOrder(Long id, Long customerId) {
        return orders.findForUpdate(id).filter(o -> customerId.equals(o.customer.getCustomerId()))
                .orElseThrow(this::notFound);
    }

    private Customer customer(String email, boolean lock) {
        Customer customer = (lock ? customers.findForProfileUpdate(email) : customers.findByEmailIgnoreCaseAndDeletedAtIsNull(email))
                .orElseThrow(() -> new BusinessException("Không tìm thấy khách hàng", HttpStatus.NOT_FOUND));
        if (!"ACTIVE".equals(customer.getStatus())) {
            throw new BusinessException("Tài khoản không hoạt động", HttpStatus.FORBIDDEN);
        }
        return customer;
    }

    private List<CartItem> selection(Long customerId) {
        return cartItems.findByCartCustomerCustomerIdAndSelectedTrueOrderByProductProductIdAsc(customerId);
    }

    private void verifySelection(List<CartItem> selected, List<CheckoutRequest.Selection> request) {
        if (selected.isEmpty()) throw conflict("Vui lòng chọn sản phẩm trong giỏ hàng.");
        Map<Long, Integer> expected = request.stream().collect(Collectors.toMap(
                CheckoutRequest.Selection::productId, CheckoutRequest.Selection::quantity, (first, duplicate) -> -1));
        if (selected.size() != request.size() || selected.stream().anyMatch(item ->
                !Objects.equals(expected.get(item.getProduct().getProductId()), item.getQuantity()))) {
            throw conflict("Giỏ hàng đã thay đổi. Vui lòng tải lại trang thanh toán.");
        }
    }

    private OrderResponse.Checkout quote(List<OrderResponse.Line> items) {
        BigDecimal subtotal = items.stream().map(i -> i.unitPrice().multiply(BigDecimal.valueOf(i.quantity())))
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal shippingFee = items.isEmpty() || subtotal.compareTo(FREE_SHIPPING_THRESHOLD) >= 0
                ? BigDecimal.ZERO : SHIPPING_FEE;
        return new OrderResponse.Checkout(items, subtotal, shippingFee, subtotal.add(shippingFee));
    }

    private OrderResponse.Line toLine(OrderItem line) {
        return new OrderResponse.Line(line.product.getProductId(), line.productName, line.quantity, line.unitPrice);
    }

    private OrderResponse summary(ShopOrder order) {
        String paymentStatus = order.status == Status.CANCELED
                && payments.existsByOrderIdAndStatus(order.id, OrderPayment.Status.PAID)
                ? OrderPayment.Status.PAID.name()
                : payments.findFirstByOrderIdOrderByIdDesc(order.id).map(p -> p.status.name()).orElse("PENDING");
        String cancelDisabledReason = cancelDisabledReason(order);
        return new OrderResponse(order.id, order.status, order.paymentMethod, paymentStatus,
                order.totalAmount, order.createdAt, order.paymentMethod == ShopOrder.Method.VNPAY ? expiresAt(order) : null,
                canRetryPayment(order), cancellationPending(order), cancelDisabledReason == null, cancelDisabledReason);
    }

    @Transactional
    public OrderResponse.Detail updateManagedStatus(Long id, Status target, String reason) {
        ShopOrder order = orders.findForUpdate(id).orElseThrow(this::notFound);
        if (target == null) throw conflict("Thiếu trạng thái.");
        if (order.status == Status.PENDING_CONFIRMATION && target == Status.CONFIRMED && order.paymentMethod == ShopOrder.Method.COD) {
            order.status = target; order.confirmedAt = Instant.now();
        } else if (order.status == Status.CONFIRMED && target == Status.SHIPPING) {
            markShipped(id);
        } else if (order.status == Status.SHIPPING && target == Status.DELIVERED) {
            if (order.paymentMethod == ShopOrder.Method.COD) {
                var payment = payments.findFirstByOrderIdOrderByIdDesc(id).orElseThrow(() -> conflict("Thiếu thanh toán COD."));
                if (payment.status != OrderPayment.Status.PENDING) throw conflict("Thanh toán COD không hợp lệ.");
                payment.status = OrderPayment.Status.PAID; payment.paidAt = Instant.now();
            }
            order.status = target; order.deliveredAt = Instant.now();
        } else if ((order.status == Status.PENDING_CONFIRMATION || order.status == Status.CONFIRMED) && target == Status.CANCELED && order.paymentMethod == ShopOrder.Method.COD) {
            if (reason == null || reason.isBlank() || reason.length() > 500) throw conflict("Nhập lý do hủy (tối đa 500 ký tự).");
            if (payments.existsByOrderIdAndStatus(id, OrderPayment.Status.PAID)) throw conflict("Đơn đã thanh toán.");
            order.cancelReason = reason.strip(); completeCancellation(order);
            payments.findFirstByOrderIdOrderByIdDesc(id).ifPresent(p -> { if (p.status == OrderPayment.Status.PENDING) p.status = OrderPayment.Status.FAILED; });
        } else throw conflict("Không thể chuyển trạng thái đơn hàng.");
        return toDetail(order);
    }

    @Transactional(readOnly = true)
    public OrderResponse.Detail managedDetail(Long id) {
        return toDetail(orders.findById(id).orElseThrow(this::notFound));
    }

    private OrderResponse.Detail toDetail(ShopOrder order) {
        return new OrderResponse.Detail(summary(order), order.recipientName, order.recipientPhone, order.shippingAddress,
                order.subtotal, order.shippingFee, order.confirmedAt, order.deliveredAt, order.canceledAt, order.cancelReason,
                lines.findByOrderIdOrderByProductProductIdAsc(order.id).stream().map(this::toLine).toList());
    }

    private boolean canRetryPayment(ShopOrder order) {
        return order.status == Status.PENDING_PAYMENT && !cancellationPending(order) && Instant.now().isBefore(expiresAt(order));
    }

    private Instant expiresAt(ShopOrder order) { return order.createdAt.plus(PAYMENT_WINDOW); }

    private boolean cancellationPending(ShopOrder order) {
        return order.status == Status.PENDING_PAYMENT && order.cancelReason != null;
    }

    private String cancelDisabledReason(ShopOrder order) {
        return switch (order.status) {
            case PENDING_PAYMENT -> null;
            case PENDING_CONFIRMATION -> order.paymentMethod == ShopOrder.Method.COD
                    ? null : "Trạng thái hiện tại không cho phép hủy đơn.";
            case CONFIRMED -> "Đơn hàng đã được xác nhận.";
            case SHIPPING -> "Đơn hàng đang vận chuyển.";
            case DELIVERED -> "Đơn hàng đã giao thành công.";
            case CANCELED -> "Đơn hàng đã hủy.";
            case PAYMENT_EXPIRED -> "Đơn hàng đã hết hạn thanh toán.";
        };
    }

    private static String newReference() { return UUID.randomUUID().toString().replace("-", ""); }

    private BusinessException notFound() { return new BusinessException("Không tìm thấy đơn hàng", HttpStatus.NOT_FOUND); }

    private BusinessException conflict(String message) { return new BusinessException(message, HttpStatus.CONFLICT); }
}
