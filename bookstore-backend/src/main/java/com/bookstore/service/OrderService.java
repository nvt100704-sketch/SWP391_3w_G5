package com.bookstore.service;
import com.bookstore.dto.request.CheckoutRequest;
import com.bookstore.dto.response.OrderResponse;
import com.bookstore.dto.response.VnpayNotification;
import com.bookstore.entity.OrderItem;
import com.bookstore.entity.OrderPayment;
import com.bookstore.entity.ShopOrder;
import com.bookstore.repository.OrderItemRepository;
import com.bookstore.repository.OrderPaymentRepository;
import com.bookstore.repository.OrderRepository;

import com.bookstore.entity.CartItem;
import com.bookstore.repository.CartItemRepository;
import com.bookstore.exception.BusinessException;
import com.bookstore.entity.Customer;
import com.bookstore.repository.CustomerRepository;
import com.bookstore.repository.ProductRepository;
import com.bookstore.entity.ShopOrder.Status;
import com.bookstore.entity.Voucher;
import com.bookstore.repository.VoucherRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.net.URI;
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
    private static final Set<Status> INACTIVE_VOUCHER_ORDER_STATUSES = Set.of(Status.CANCELED, Status.PAYMENT_EXPIRED);
    private static final Set<String> FAILED_GATEWAY_CODES = Set.of("09", "10", "11", "12", "13", "24", "51", "65", "75", "79");

    private final CustomerRepository customers;
    private final CartItemRepository cartItems;
    private final ProductRepository products;
    private final InventoryService inventory;
    private final OrderRepository orders;
    private final OrderItemRepository lines;
    private final OrderPaymentRepository payments;
    private final VnpayGateway gateway;
    private final VoucherRepository voucherRepository;
    private final VoucherService voucherService;

    public OrderService(CustomerRepository customers, CartItemRepository cartItems, ProductRepository products,
                        InventoryService inventory, OrderRepository orders, OrderItemRepository lines,
                        OrderPaymentRepository payments, VnpayGateway gateway,
                        VoucherRepository voucherRepository, VoucherService voucherService) {
        this.customers = customers;
        this.cartItems = cartItems;
        this.products = products;
        this.inventory = inventory;
        this.orders = orders;
        this.lines = lines;
        this.payments = payments;
        this.gateway = gateway;
        this.voucherRepository = voucherRepository;
        this.voucherService = voucherService;
    }

    @Transactional(readOnly = true)
    public OrderResponse.Checkout checkout(String email, String voucherCode) {
        Long customerId = customer(email, false).getCustomerId();
        var selected = selection(customerId);
        var itemLines = selected.stream().map(item -> new OrderResponse.Line(
                item.getProduct().getProductId(), item.getProduct().getName(),
                item.getQuantity(), item.getProduct().getSellingPrice(), item.getProduct().getImageUrl())).toList();

        String appliedCode = null;
        BigDecimal voucherDiscount = BigDecimal.ZERO;
        if (voucherCode != null && !voucherCode.isBlank() && !itemLines.isEmpty()) {
            BigDecimal subtotal = computeSubtotal(itemLines);
            String normalizedCode = voucherCode.trim().toUpperCase(Locale.ROOT);
            Voucher voucher = voucherRepository.findByCodeIgnoreCaseAndDeletedAtIsNull(normalizedCode).orElse(null);
            if (voucher != null) {
                try {
                    long usedCount = orders.countActiveVoucherUsage(voucher.getVoucherId(), INACTIVE_VOUCHER_ORDER_STATUSES);
                    long customerUsedCount = orders.countCustomerVoucherUsage(customerId, voucher.getVoucherId(), INACTIVE_VOUCHER_ORDER_STATUSES);
                    voucherService.validateVoucherForOrder(voucher, subtotal, usedCount, customerUsedCount);
                    appliedCode = voucher.getCode();
                    voucherDiscount = voucherService.calculateDiscount(voucher, subtotal);
                } catch (BusinessException ignored) {
                    // Gracefully omit voucher if cart subtotal/status no longer satisfies voucher conditions
                }
            }
        }
        return quote(itemLines, appliedCode, voucherDiscount);
    }

    @Transactional
    public OrderResponse.Placed place(String email, CheckoutRequest request, String ip) {
        Customer customer = customer(email, true);
        Long customerId = customer.getCustomerId();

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
            if (!"ACTIVE".equals(product.getStatus())
                    || product.getCategory() == null
                    || product.getCategory().getDeletedAt() != null
                    || !"ACTIVE".equals(product.getCategory().getStatus())) {
                throw conflict(product.getName() + " hiện không được bán.");
            }
            orderLines.add(new OrderItem(order, product, item.getQuantity()));
        }

        var lineDtos = orderLines.stream().map(this::toLine).toList();
        BigDecimal subtotal = computeSubtotal(lineDtos);
        if (request.voucherCode() != null && !request.voucherCode().isBlank()) {
            String normalizedCode = request.voucherCode().trim().toUpperCase(Locale.ROOT);
            Voucher voucher = voucherRepository.findForUpdateByCode(normalizedCode)
                    .orElseThrow(() -> new BusinessException("Mã giảm giá không tồn tại", HttpStatus.BAD_REQUEST));
            long usedCount = orders.countActiveVoucherUsage(voucher.getVoucherId(), INACTIVE_VOUCHER_ORDER_STATUSES);
            long customerUsedCount = orders.countCustomerVoucherUsage(customerId, voucher.getVoucherId(), INACTIVE_VOUCHER_ORDER_STATUSES);
            voucherService.validateVoucherForOrder(voucher, subtotal, usedCount, customerUsedCount);
            order.voucher = voucher;
            order.voucherDiscount = voucherService.calculateDiscount(voucher, subtotal);
        } else {
            order.voucher = null;
            order.voucherDiscount = BigDecimal.ZERO;
        }

        var quote = quote(lineDtos, order.voucher != null ? order.voucher.getCode() : null, order.voucherDiscount);
        order.subtotal = quote.subtotal();
        order.voucherDiscount = quote.voucherDiscount();
        order.shippingFee = quote.shippingFee();
        order.totalAmount = quote.totalAmount();
        if (order.totalAmount.compareTo(request.expectedTotal()) != 0) {
            throw conflict("Giá trị giỏ hàng hoặc mã giảm giá đã thay đổi. Vui lòng tải lại trang thanh toán.");
        }
        if (online && order.totalAmount.compareTo(BigDecimal.ZERO) <= 0) {
            throw new BusinessException("Đơn hàng 0₫ vui lòng chọn thanh toán khi nhận hàng (COD).", HttpStatus.BAD_REQUEST);
        }
        if (order.totalAmount.compareTo(MAX_ORDER_TOTAL) > 0
                || (online && VnpayGateway.amount(order.totalAmount).length() > 12)) {
            throw new BusinessException("Tổng thanh toán vượt giới hạn cho phép.");
        }

        orders.save(order);
        for (OrderItem line : lines.saveAll(orderLines)) {
            inventory.reserve(line.product.getProductId(), line.quantity, line);
        }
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

    public record ReturnResult(Long orderId, String outcome) {}

    @Transactional
    public URI handleReturn(Map<String, String> params) {
        ReturnResult result = processReturn(params);
        return gateway.resultLocation(result.orderId(), result.outcome());
    }

    public URI errorReturnLocation() {
        return gateway.resultLocation(null, "error");
    }

    private ReturnResult processReturn(Map<String, String> params) {
        if (!gateway.validCallback(params) || params.get("vnp_TxnRef") == null) {
            return new ReturnResult(null, "invalid");
        }
        Long orderId = payments.findOrderIdByMerchantRef(params.get("vnp_TxnRef")).orElse(null);
        if (orderId == null) {
            return new ReturnResult(null, "invalid");
        }
        VnpayNotification notification = acknowledge(params);
        String rspCode = notification.code();
        if ("04".equals(rspCode) || "97".equals(rspCode)) {
            return new ReturnResult(orderId, "invalid");
        }
        if ("00".equals(rspCode) || "02".equals(rspCode)) {
            String responseCode = params.getOrDefault("vnp_ResponseCode", "");
            String transactionStatus = params.getOrDefault("vnp_TransactionStatus", "");
            if ("00".equals(responseCode) && "00".equals(transactionStatus)) {
                return new ReturnResult(orderId, "success");
            }
            if ("24".equals(responseCode)) {
                return new ReturnResult(orderId, "cancelled");
            }
            return new ReturnResult(orderId, "failed");
        }
        return new ReturnResult(orderId, "error");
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
        markShipped(orders.findForUpdate(orderId).orElseThrow(this::notFound));
    }

    // Caller must already hold the order lock in its transaction.
    void markShipped(ShopOrder order) {
        if (order.status != Status.CONFIRMED) throw conflict("Chỉ đơn đã xác nhận mới được chuyển sang vận chuyển.");
        changeReservedStock(order.id, true);
        order.status = Status.SHIPPING;
    }

    private void changeReservedStock(Long orderId, boolean ship) {
        for (OrderItem line : lines.findByOrderIdOrderByProductProductIdAsc(orderId)) {
            inventory.settleReservation(line.product.getProductId(), line.quantity, line, ship);
        }
    }

    void completeCancellation(ShopOrder order) {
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

    private BigDecimal computeSubtotal(List<OrderResponse.Line> items) {
        return items.stream().map(i -> i.unitPrice().multiply(BigDecimal.valueOf(i.quantity())))
                .reduce(BigDecimal.ZERO, BigDecimal::add);
    }

    private OrderResponse.Checkout quote(List<OrderResponse.Line> items, String voucherCode, BigDecimal voucherDiscount) {
        BigDecimal subtotal = computeSubtotal(items);
        BigDecimal discount = voucherDiscount == null ? BigDecimal.ZERO : voucherDiscount.min(subtotal).max(BigDecimal.ZERO);
        BigDecimal shippingFee = items.isEmpty() || subtotal.compareTo(FREE_SHIPPING_THRESHOLD) >= 0
                ? BigDecimal.ZERO : SHIPPING_FEE;
        BigDecimal totalAmount = subtotal.subtract(discount).add(shippingFee).max(BigDecimal.ZERO);
        return new OrderResponse.Checkout(items, subtotal, voucherCode, discount, shippingFee, totalAmount);
    }

    private OrderResponse.Line toLine(OrderItem line) {
        return new OrderResponse.Line(line.product.getProductId(), line.productName, line.quantity, line.unitPrice, line.product.getImageUrl());
    }

    OrderResponse summary(ShopOrder order) {
        String paymentStatus = order.status == Status.CANCELED
                && payments.existsByOrderIdAndStatus(order.id, OrderPayment.Status.PAID)
                ? OrderPayment.Status.PAID.name()
                : payments.findFirstByOrderIdOrderByIdDesc(order.id).map(p -> p.status.name()).orElse("PENDING");
        String cancelDisabledReason = cancelDisabledReason(order);
        return new OrderResponse(order.id, order.status, order.paymentMethod, paymentStatus,
                order.totalAmount, order.createdAt, order.paymentMethod == ShopOrder.Method.VNPAY ? expiresAt(order) : null,
                canRetryPayment(order), cancellationPending(order), cancelDisabledReason == null, cancelDisabledReason);
    }

    OrderResponse.Detail toDetail(ShopOrder order) {
        String voucherCode = order.voucher != null ? order.voucher.getCode() : null;
        BigDecimal voucherDiscount = order.voucherDiscount != null ? order.voucherDiscount : BigDecimal.ZERO;
        return new OrderResponse.Detail(summary(order), order.recipientName, order.recipientPhone, order.shippingAddress,
                order.subtotal, voucherCode, voucherDiscount, order.shippingFee, order.confirmedAt, order.deliveredAt,
                order.canceledAt, order.cancelReason,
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
