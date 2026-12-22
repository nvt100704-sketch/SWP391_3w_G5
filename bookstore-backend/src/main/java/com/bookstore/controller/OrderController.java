package com.bookstore.controller;
import com.bookstore.dto.request.CheckoutRequest;
import com.bookstore.dto.response.OrderResponse;
import com.bookstore.dto.response.VnpayNotification;
import com.bookstore.service.OrderService;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import java.security.Principal;
import java.util.Map;

@RestController
@RequestMapping("/api")
public class OrderController {
    private static final Logger log = LoggerFactory.getLogger(OrderController.class);

    private final OrderService orders;

    public OrderController(OrderService orders) {
        this.orders = orders;
    }

    @GetMapping("/orders/checkout")
    public ResponseEntity<OrderResponse.Checkout> checkout(
            Principal customer,
            @RequestParam(required = false) String voucherCode) {
        return ResponseEntity.ok(orders.checkout(customer.getName(), voucherCode));
    }

    @PostMapping("/orders")
    public ResponseEntity<OrderResponse.Placed> place(Principal customer, @Valid @RequestBody CheckoutRequest request,
                                                      HttpServletRequest servletRequest) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(orders.place(customer.getName(), request, clientIp(servletRequest)));
    }

    @GetMapping("/orders")
    public ResponseEntity<OrderResponse.History> history(Principal customer, @RequestParam(defaultValue = "0") int page) {
        return ResponseEntity.ok(orders.history(customer.getName(), page));
    }

    @GetMapping("/orders/{id}")
    public ResponseEntity<OrderResponse.Detail> detail(Principal customer, @PathVariable Long id) {
        return ResponseEntity.ok(orders.detail(customer.getName(), id));
    }

    @PostMapping("/orders/{id}/cancel")
    public ResponseEntity<OrderResponse.Detail> cancel(Principal customer, @PathVariable Long id,
                                                         @Valid @RequestBody(required = false) OrderResponse.Cancellation request) {
        return ResponseEntity.ok(orders.cancel(customer.getName(), id, request == null ? null : request.reason()));
    }

    @PostMapping("/orders/{id}/payment")
    public ResponseEntity<OrderResponse.Placed> payment(Principal customer, @PathVariable Long id,
                                                         HttpServletRequest servletRequest) {
        return ResponseEntity.ok(orders.retryPayment(customer.getName(), id, clientIp(servletRequest)));
    }

    @GetMapping("/payments/vnpay/ipn")
    public ResponseEntity<VnpayNotification> notify(@RequestParam Map<String, String> params) {
        try {
            return ResponseEntity.ok(orders.acknowledge(params));
        } catch (RuntimeException ex) {
            log.error("Could not apply VNPay IPN notification", ex);
            return ResponseEntity.ok(new VnpayNotification("99", "Unable to update transaction"));
        }
    }

    @GetMapping("/payments/vnpay/return")
    public ResponseEntity<Void> paymentReturn(@RequestParam Map<String, String> params) {
        try {
            return ResponseEntity.status(HttpStatus.SEE_OTHER)
                    .location(orders.handleReturn(params)).build();
        } catch (RuntimeException ex) {
            log.error("Could not process VNPay return callback", ex);
            return ResponseEntity.status(HttpStatus.SEE_OTHER)
                    .location(orders.errorReturnLocation()).build();
        }
    }

    private static String clientIp(HttpServletRequest request) {
        String forwarded = request.getHeader("X-Forwarded-For");
        String ip = (forwarded != null && !forwarded.isBlank())
                ? forwarded.split(",")[0].trim()
                : request.getRemoteAddr();
        if (ip == null || ip.isBlank() || "0:0:0:0:0:0:0:1".equals(ip) || "::1".equals(ip)) {
            return "127.0.0.1";
        }
        return ip;
    }
}
