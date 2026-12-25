package com.bookstore.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
@EnableScheduling
public class OrderPaymentExpiry {
    private static final Logger log = LoggerFactory.getLogger(OrderPaymentExpiry.class);

    private final OrderPaymentService paymentService;
    private final VnpayGateway gateway;

    public OrderPaymentExpiry(OrderPaymentService paymentService, VnpayGateway gateway) {
        this.paymentService = paymentService;
        this.gateway = gateway;
    }

    @Scheduled(fixedDelay = 15_000)
    public void releaseExpiredOrders() {
        for (Long id : paymentService.expiredIds()) {
            try {
                reconcilePayment(id);
            } catch (RuntimeException error) {
                log.warn("Unable to reconcile expired VNPay order {} ({})", id, error.getClass().getSimpleName());
            }
        }
    }

    private void reconcilePayment(Long orderId) {
        VnpayGateway.Query pending = paymentService.pendingAttempt(orderId);
        if (pending == null) {
            VnpayGateway.Result unpaid = new VnpayGateway.Result(VnpayGateway.Outcome.UNPAID, null);
            paymentService.applyExpiry(orderId, null, unpaid);
            return;
        }
        VnpayGateway.Result result = gateway.query(pending);
        paymentService.applyExpiry(orderId, pending.reference(), result);
    }
}
