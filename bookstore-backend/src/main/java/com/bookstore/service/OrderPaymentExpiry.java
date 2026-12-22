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

    private final OrderService orders;
    private final VnpayGateway gateway;

    public OrderPaymentExpiry(OrderService orders, VnpayGateway gateway) {
        this.orders = orders;
        this.gateway = gateway;
    }

    @Scheduled(fixedDelay = 15_000)
    public void releaseExpiredOrders() {
        for (Long id : orders.expiredIds()) {
            try {
                var pending = orders.pendingAttempt(id).orElse(null);
                if (pending == null) {
                    orders.applyExpiry(id, null, new VnpayGateway.Result(VnpayGateway.Outcome.UNPAID, null));
                } else {
                    orders.applyExpiry(id, pending.reference(), gateway.query(pending));
                }
            } catch (RuntimeException error) {
                log.warn("Unable to reconcile expired VNPay order {} ({})", id, error.getClass().getSimpleName());
            }
        }
    }
}
