package com.bookstore.service;

import com.bookstore.dto.response.OrderResponse;
import com.bookstore.entity.Customer;
import com.bookstore.entity.OrderItem;
import com.bookstore.entity.OrderPayment;
import com.bookstore.entity.ShopOrder;
import com.bookstore.entity.ShopOrder.Status;
import com.bookstore.exception.BusinessException;
import com.bookstore.repository.CustomerRepository;
import com.bookstore.repository.OrderItemRepository;
import com.bookstore.repository.OrderPaymentRepository;
import com.bookstore.repository.OrderRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

@Service
public class OrderService {

    private static final int PAGE_SIZE = 10;

    private final CustomerRepository customerRepository;
    private final OrderRepository orderRepository;
    private final OrderItemRepository orderItemRepository;
    private final OrderPaymentRepository paymentRepository;
    private final InventoryService inventoryService;

    public OrderService(CustomerRepository customerRepository,
                        OrderRepository orderRepository,
                        OrderItemRepository orderItemRepository,
                        OrderPaymentRepository paymentRepository,
                        InventoryService inventoryService) {
        this.customerRepository = customerRepository;
        this.orderRepository = orderRepository;
        this.orderItemRepository = orderItemRepository;
        this.paymentRepository = paymentRepository;
        this.inventoryService = inventoryService;
    }

    @Transactional(readOnly = true)
    public OrderResponse.History history(String email, int page) {
        Long customerId = getCustomer(email).getCustomerId();
        Sort newestFirst = Sort.by(Sort.Direction.DESC, "createdAt", "id");
        PageRequest request = PageRequest.of(Math.clamp(page, 0, 100_000), PAGE_SIZE, newestFirst);
        Page<ShopOrder> orders = orderRepository.findByCustomerCustomerId(customerId, request);

        List<OrderResponse> results = new ArrayList<>();
        for (ShopOrder order : orders) {
            results.add(summary(order));
        }
        return new OrderResponse.History(results, orders.getNumber(), orders.getTotalPages());
    }

    @Transactional(readOnly = true)
    public OrderResponse.Detail detail(String email, Long orderId) {
        Long customerId = getCustomer(email).getCustomerId();
        ShopOrder order = orderRepository.findByIdAndCustomerCustomerId(orderId, customerId)
                .orElseThrow(this::orderNotFound);
        return toDetail(order);
    }

    @Transactional
    public OrderResponse.Detail cancel(String email, Long orderId, String reason) {
        ShopOrder order = lockCustomerOrder(email, orderId);
        String error = cancelDisabledReason(order);
        if (error != null) {
            throw new BusinessException(error, HttpStatus.CONFLICT);
        }

        OrderPayment payment = paymentRepository.findFirstByOrderIdOrderByIdDesc(orderId).orElse(null);
        if (payment != null && payment.getStatus() == OrderPayment.Status.PAID) {
            throw new BusinessException("Đơn hàng đã được thanh toán.", HttpStatus.CONFLICT);
        }

        if (reason != null && !reason.isBlank()) {
            order.setCancelReason(reason.strip());
        }
        completeCancellation(order);
        if (payment != null && payment.getStatus() == OrderPayment.Status.PENDING) {
            payment.markFailed();
        }
        return toDetail(order);
    }

    Customer getCustomer(String email) {
        Customer customer = customerRepository.findByEmailIgnoreCaseAndDeletedAtIsNull(email)
                .orElseThrow(this::customerNotFound);
        return requireActive(customer);
    }

    Customer lockCustomerForCheckout(String email) {
        Customer customer = customerRepository.findForProfileUpdate(email)
                .orElseThrow(this::customerNotFound);
        return requireActive(customer);
    }

    private Customer requireActive(Customer customer) {
        if (!"ACTIVE".equals(customer.getStatus())) {
            throw new BusinessException("Tài khoản không hoạt động", HttpStatus.FORBIDDEN);
        }
        return customer;
    }

    ShopOrder lockCustomerOrder(String email, Long orderId) {
        Long customerId = getCustomer(email).getCustomerId();
        ShopOrder order = orderRepository.findForUpdate(orderId).orElseThrow(this::orderNotFound);
        if (!customerId.equals(order.getCustomer().getCustomerId())) {
            throw orderNotFound();
        }
        return order;
    }

    void saveAndReserveStock(ShopOrder order, List<OrderItem> items) {
        orderRepository.save(order);
        for (OrderItem item : orderItemRepository.saveAll(items)) {
            inventoryService.reserve(item.getProduct().getProductId(), item.getQuantity(), item);
        }
    }

    void completeCancellation(ShopOrder order) {
        releaseReservedStock(order.getId());
        order.cancel();
    }

    void releaseReservedStock(Long orderId) {
        for (OrderItem item : orderItemRepository.findItemsByOrderId(orderId)) {
            inventoryService.settleReservation(item.getProduct().getProductId(), item.getQuantity(), item, false);
        }
    }

    @Transactional
    public void markShipped(Long orderId) {
        ShopOrder order = orderRepository.findForUpdate(orderId).orElseThrow(this::orderNotFound);
        markShipped(order);
    }

    void markShipped(ShopOrder order) {
        if (order.getStatus() != Status.CONFIRMED) {
            throw new BusinessException("Chỉ đơn đã xác nhận mới được chuyển sang vận chuyển.", HttpStatus.CONFLICT);
        }
        for (OrderItem item : orderItemRepository.findItemsByOrderId(order.getId())) {
            inventoryService.settleReservation(item.getProduct().getProductId(), item.getQuantity(), item, true);
        }
        order.markShipped();
    }

    OrderResponse summary(ShopOrder order) {
        String cancelReason = cancelDisabledReason(order);
        Instant deadline = null;
        if (order.getPaymentMethod() == ShopOrder.Method.VNPAY) {
            deadline = order.paymentDeadline();
        }
        return new OrderResponse(
                order.getId(), order.getStatus(), order.getPaymentMethod(), paymentStatus(order),
                order.getTotalAmount(), order.getCreatedAt(), deadline,
                order.canRetryPayment(), order.hasPendingCancellation(), cancelReason == null, cancelReason
        );
    }

    private String paymentStatus(ShopOrder order) {
        Long orderId = order.getId();
        if (order.getStatus() == Status.CANCELED &&
                paymentRepository.existsByOrderIdAndStatus(orderId, OrderPayment.Status.PAID)) {
            return OrderPayment.Status.PAID.name();
        }

        OrderPayment latest = paymentRepository.findFirstByOrderIdOrderByIdDesc(orderId).orElse(null);
        if (latest == null) {
            return OrderPayment.Status.PENDING.name();
        }
        return latest.getStatus().name();
    }

    OrderResponse.Detail toDetail(ShopOrder order) {
        String voucherCode = null;
        if (order.getVoucher() != null) {
            voucherCode = order.getVoucher().getCode();
        }
        BigDecimal discount = order.getVoucherDiscount();
        if (discount == null) {
            discount = BigDecimal.ZERO;
        }

        List<OrderResponse.Line> items = new ArrayList<>();
        for (OrderItem item : orderItemRepository.findItemsByOrderId(order.getId())) {
            items.add(new OrderResponse.Line(
                    item.getProduct().getProductId(), item.getProductName(), item.getQuantity(),
                    item.getUnitPrice(), item.getProduct().getImageUrl()
            ));
        }
        return new OrderResponse.Detail(
                summary(order), order.getRecipientName(), order.getRecipientPhone(), order.getShippingAddress(),
                order.getSubtotal(), voucherCode, discount, order.getShippingFee(),
                order.getConfirmedAt(), order.getDeliveredAt(), order.getCanceledAt(), order.getCancelReason(), items
        );
    }

    private String cancelDisabledReason(ShopOrder order) {
        return switch (order.getStatus()) {
            case PENDING_PAYMENT -> null;
            case PENDING_CONFIRMATION -> order.getPaymentMethod() == ShopOrder.Method.COD
                    ? null : "Trạng thái hiện tại không cho phép hủy đơn.";
            case CONFIRMED -> "Đơn hàng đã được xác nhận.";
            case SHIPPING -> "Đơn hàng đang vận chuyển.";
            case DELIVERED -> "Đơn hàng đã giao thành công.";
            case CANCELED -> "Đơn hàng đã hủy.";
            case PAYMENT_EXPIRED -> "Đơn hàng đã hết hạn thanh toán.";
        };
    }

    private BusinessException customerNotFound() {
        return new BusinessException("Không tìm thấy khách hàng", HttpStatus.NOT_FOUND);
    }

    private BusinessException orderNotFound() {
        return new BusinessException("Không tìm thấy đơn hàng", HttpStatus.NOT_FOUND);
    }
}
