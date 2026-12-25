package com.bookstore.controller;

import com.bookstore.dto.request.CancelOrderRequest;
import com.bookstore.dto.request.CheckoutRequest;
import com.bookstore.dto.response.OrderResponse;
import com.bookstore.dto.response.VnpayNotification;
import com.bookstore.service.CheckoutService;
import com.bookstore.service.OrderPaymentService;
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

    private final OrderService orderService;
    private final CheckoutService checkoutService;
    private final OrderPaymentService paymentService;

    public OrderController(OrderService orderService, CheckoutService checkoutService, OrderPaymentService paymentService) {
        this.orderService = orderService;
        this.checkoutService = checkoutService;
        this.paymentService = paymentService;
    }

    @GetMapping("/orders/checkout")
    public OrderResponse.Checkout checkout(Principal customer, @RequestParam(required = false) String voucherCode) {
        return checkoutService.checkout(customer.getName(), voucherCode);
    }

    @PostMapping("/orders")
    @ResponseStatus(HttpStatus.CREATED)
    public OrderResponse.Placed place(Principal customer,
                                      @Valid @RequestBody CheckoutRequest request,
                                      HttpServletRequest servletRequest) {
        return checkoutService.place(customer.getName(), request, clientIp(servletRequest));
    }

    @GetMapping("/orders")
    public OrderResponse.History history(Principal customer, @RequestParam(defaultValue = "0") int page) {
        return orderService.history(customer.getName(), page);
    }

    @GetMapping("/orders/{id}")
    public OrderResponse.Detail detail(Principal customer, @PathVariable Long id) {
        return orderService.detail(customer.getName(), id);
    }

    @PostMapping("/orders/{id}/cancel")
    public OrderResponse.Detail cancel(Principal customer,
                                       @PathVariable Long id,
                                       @Valid @RequestBody(required = false) CancelOrderRequest request) {
        String reason = request == null ? null : request.reason();
        return orderService.cancel(customer.getName(), id, reason);
    }

    @PostMapping("/orders/{id}/payment")
    public OrderResponse.Placed retryPayment(Principal customer, @PathVariable Long id, HttpServletRequest request) {
        return paymentService.retryPayment(customer.getName(), id, clientIp(request));
    }

    @GetMapping("/payments/vnpay/ipn")
    public VnpayNotification receiveIpn(@RequestParam Map<String, String> params) {
        try {
            return paymentService.acknowledge(params);
        } catch (RuntimeException ex) {
            log.error("Could not apply VNPay IPN notification", ex);
            return new VnpayNotification("99", "Unable to update transaction");
        }
    }

    @GetMapping("/payments/vnpay/return")
    public ResponseEntity<Void> paymentReturn(@RequestParam Map<String, String> params) {
        try {
            return ResponseEntity.status(HttpStatus.SEE_OTHER)
                    .location(paymentService.handleReturn(params)).build();
        } catch (RuntimeException ex) {
            log.error("Could not process VNPay return callback", ex);
            return ResponseEntity.status(HttpStatus.SEE_OTHER)
                    .location(paymentService.errorReturnLocation()).build();
        }
    }

    private static String clientIp(HttpServletRequest request) {
        String ip = request.getRemoteAddr();
        if (ip == null || ip.isBlank() || "0:0:0:0:0:0:0:1".equals(ip) || "::1".equals(ip)) {
            return "127.0.0.1";
        }
        return ip;
    }
}
