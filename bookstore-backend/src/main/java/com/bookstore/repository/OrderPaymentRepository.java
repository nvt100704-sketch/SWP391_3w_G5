package com.bookstore.repository;

import com.bookstore.entity.OrderPayment;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;

public interface OrderPaymentRepository extends JpaRepository<OrderPayment, Long> {
    Optional<OrderPayment> findFirstByOrderIdOrderByIdDesc(Long orderId);

    Optional<OrderPayment> findByMerchantRef(String merchantRef);

    boolean existsByOrderIdAndStatus(Long orderId, OrderPayment.Status status);

    @Query("select p.order.id from OrderPayment p where p.merchantRef = :ref")
    Optional<Long> findOrderIdByMerchantRef(@Param("ref") String ref);
}
