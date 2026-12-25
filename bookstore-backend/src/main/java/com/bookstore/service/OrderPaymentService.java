package com.bookstore.service;

import com.bookstore.dto.response.OrderResponse;
import com.bookstore.dto.response.VnpayNotification;
import com.bookstore.entity.OrderPayment;
import com.bookstore.entity.ShopOrder;
import com.bookstore.entity.ShopOrder.Status;
import com.bookstore.exception.BusinessException;
import com.bookstore.repository.OrderPaymentRepository;
import com.bookstore.repository.OrderRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.net.URI;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;

@Service
public class OrderPaymentService {

    private static final Logger log = LoggerFactory.getLogger(OrderPaymentService.class);
    private static final Set<String> FAILED_CODES = Set.of("09", "10", "11", "12", "13", "24", "51", "65", "75", "79");

    private final OrderRepository orderRepository;
    private final OrderPaymentRepository paymentRepository;
    private final OrderService orderService;
    private final VnpayGateway gateway;

    public OrderPaymentService(OrderRepository orderRepository,
                               OrderPaymentRepository paymentRepository,
                               OrderService orderService,
                               VnpayGateway gateway) {
        this.orderRepository = orderRepository;
        this.paymentRepository = paymentRepository;
        this.orderService = orderService;
        this.gateway = gateway;
    }

    void requireVnpay() {
        gateway.requireConfigured();
    }

    OrderResponse.Placed createPayment(ShopOrder order, String clientIp) {
        if (order.getPaymentMethod() == ShopOrder.Method.COD) {
            paymentRepository.save(new OrderPayment(order, null, order.getCreatedAt()));
            return new OrderResponse.Placed(order.getId(), null);
        }

        OrderPayment payment = newVnpayPayment(order, order.getCreatedAt());
        return paymentLink(order, payment, clientIp);
    }

    @Transactional
    public OrderResponse.Placed retryPayment(String email, Long orderId, String clientIp) {
        ShopOrder order = orderService.lockCustomerOrder(email, orderId);
        if (!order.canRetryPayment()) {
            throw new BusinessException("Đơn hàng đã hết hạn hoặc không còn chờ thanh toán.", HttpStatus.CONFLICT);
        }
        gateway.requireConfigured();

        OrderPayment payment = pendingPayment(orderId);
        if (payment == null) {
            payment = newVnpayPayment(order, Instant.now().truncatedTo(ChronoUnit.SECONDS));
        }
        return paymentLink(order, payment, clientIp);
    }

    private OrderPayment newVnpayPayment(ShopOrder order, Instant createdAt) {
        String reference = UUID.randomUUID().toString().replace("-", "");
        return paymentRepository.save(new OrderPayment(order, reference, createdAt));
    }

    private OrderResponse.Placed paymentLink(ShopOrder order, OrderPayment payment, String clientIp) {
        String url = gateway.paymentUrl(order.getId(), payment, order.paymentDeadline(), clientIp);
        return new OrderResponse.Placed(order.getId(), url);
    }

    @Transactional
    public VnpayNotification acknowledge(Map<String, String> params) {
        if (!gateway.validCallback(params)) {
            return new VnpayNotification("97", "Invalid checksum");
        }
        Long orderId = findOrderId(params);
        if (orderId == null) {
            return new VnpayNotification("01", "Order not found");
        }
        return processPayment(orderId, params);
    }

    @Transactional
    public URI handleReturn(Map<String, String> params) {
        if (!gateway.validCallback(params)) {
            return gateway.resultLocation(null, "invalid");
        }
        Long orderId = findOrderId(params);
        if (orderId == null) {
            return gateway.resultLocation(null, "invalid");
        }

        VnpayNotification result = processPayment(orderId, params);
        String outcome = returnOutcome(result.code(), params);
        return gateway.resultLocation(orderId, outcome);
    }

    public URI errorReturnLocation() {
        return gateway.resultLocation(null, "error");
    }

    private Long findOrderId(Map<String, String> params) {
        String reference = params.get("vnp_TxnRef");
        if (reference == null) {
            return null;
        }
        return paymentRepository.findOrderIdByMerchantRef(reference).orElse(null);
    }

    private VnpayNotification processPayment(Long orderId, Map<String, String> params) {
        ShopOrder order = orderRepository.findForUpdate(orderId).orElseThrow(this::orderNotFound);
        String reference = params.get("vnp_TxnRef");
        OrderPayment payment = paymentRepository.findByMerchantRef(reference).orElseThrow(this::orderNotFound);

        if (!VnpayGateway.amount(payment.getAmount()).equals(params.get("vnp_Amount"))) {
            return new VnpayNotification("04", "Invalid amount");
        }
        if (payment.getStatus() == OrderPayment.Status.PAID) {
            return new VnpayNotification("02", "Already processed");
        }

        String responseCode = params.getOrDefault("vnp_ResponseCode", "");
        String transactionStatus = params.get("vnp_TransactionStatus");
        if (isSuccessful(params)) {
            return processSuccess(order, payment, params.getOrDefault("vnp_TransactionNo", ""));
        }
        if (FAILED_CODES.contains(responseCode) || "02".equals(transactionStatus)) {
            return processFailure(order, payment, responseCode);
        }
        return new VnpayNotification("99", "Transaction not final");
    }

    private boolean isSuccessful(Map<String, String> params) {
        return "00".equals(params.get("vnp_ResponseCode")) && "00".equals(params.get("vnp_TransactionStatus"));
    }

    private VnpayNotification processSuccess(ShopOrder order, OrderPayment payment, String transactionNumber) {
        if (!transactionNumber.matches("[0-9]{1,100}")) {
            return new VnpayNotification("99", "Invalid transaction number");
        }
        if (order.getStatus() == Status.CANCELED) {
            payment.confirmVnpay(transactionNumber);
            log.warn("VNPay payment recorded after cancellation for order {} (transaction {})",
                    order.getId(), transactionNumber);
        } else if (order.getStatus() == Status.PENDING_PAYMENT) {
            confirmPaidOrder(order, payment, transactionNumber);
        } else {
            log.error("Verified VNPay payment needs reconciliation for order {}", order.getId());
            return new VnpayNotification("99", "Payment needs reconciliation");
        }
        return new VnpayNotification("00", "Confirm success");
    }

    private void confirmPaidOrder(ShopOrder order, OrderPayment payment, String transactionNumber) {
        payment.confirmVnpay(transactionNumber);
        order.confirm(payment.getPaidAt());
        order.setCancelReason(null);
    }

    private VnpayNotification processFailure(ShopOrder order, OrderPayment payment, String code) {
        if (payment.getStatus() != OrderPayment.Status.PENDING) {
            return new VnpayNotification("02", "Already processed");
        }
        payment.recordVnpayFailure(code);
        if (order.hasPendingCancellation()) {
            orderService.completeCancellation(order);
        }
        return new VnpayNotification("00", "Confirm success");
    }

    private String returnOutcome(String resultCode, Map<String, String> params) {
        if ("04".equals(resultCode) || "97".equals(resultCode)) {
            return "invalid";
        }
        if (!"00".equals(resultCode) && !"02".equals(resultCode)) {
            return "error";
        }
        if (isSuccessful(params)) {
            return "success";
        }
        if ("24".equals(params.get("vnp_ResponseCode"))) {
            return "cancelled";
        }
        return "failed";
    }

    @Transactional(readOnly = true)
    public List<Long> expiredIds() {
        Instant cutoff = Instant.now().minus(ShopOrder.PAYMENT_WINDOW);
        return orderRepository.findExpiredIds(Status.PENDING_PAYMENT, cutoff, PageRequest.of(0, 32));
    }

    @Transactional(readOnly = true)
    public VnpayGateway.Query pendingAttempt(Long orderId) {
        OrderPayment payment = pendingPayment(orderId);
        if (payment == null) {
            return null;
        }
        return new VnpayGateway.Query(payment.getMerchantRef(), payment.getAmount(), payment.getCreatedAt());
    }

    private OrderPayment pendingPayment(Long orderId) {
        OrderPayment payment = paymentRepository.findFirstByOrderIdOrderByIdDesc(orderId).orElse(null);
        if (payment != null && payment.getStatus() == OrderPayment.Status.PENDING) {
            return payment;
        }
        return null;
    }

    @Transactional
    public void applyExpiry(Long orderId, String checkedReference, VnpayGateway.Result result) {
        ShopOrder order = orderRepository.findForUpdate(orderId).orElseThrow(this::orderNotFound);
        if (order.getStatus() != Status.PENDING_PAYMENT || Instant.now().isBefore(order.paymentDeadline())) {
            return;
        }

        OrderPayment payment = pendingPayment(orderId);
        if (payment != null) {
            if (!Objects.equals(payment.getMerchantRef(), checkedReference)) {
                return;
            }
            if (result.outcome() == VnpayGateway.Outcome.PAID) {
                confirmPaidOrder(order, payment, result.transactionRef());
                return;
            }
            if (result.outcome() != VnpayGateway.Outcome.UNPAID) {
                return;
            }
            payment.expire();
        }

        if (order.hasPendingCancellation()) {
            orderService.completeCancellation(order);
        } else {
            orderService.releaseReservedStock(orderId);
            order.expirePayment();
        }
    }

    private BusinessException orderNotFound() {
        return new BusinessException("Không tìm thấy đơn hàng", HttpStatus.NOT_FOUND);
    }
}
