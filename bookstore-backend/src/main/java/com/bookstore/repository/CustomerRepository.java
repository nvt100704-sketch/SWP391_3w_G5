package com.bookstore.repository;
import com.bookstore.entity.Customer;

import jakarta.persistence.LockModeType;
import com.bookstore.entity.ShopOrder;
import java.math.BigDecimal;
import java.time.Instant;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;

public interface CustomerRepository extends JpaRepository<Customer, Long>, JpaSpecificationExecutor<Customer> {

    Optional<Customer> findByCustomerIdAndDeletedAtIsNull(Long customerId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select c from Customer c where c.customerId = :id and c.deletedAt is null")
    Optional<Customer> findManagementForUpdate(@Param("id") Long id);

    interface OrderView {
        Long getOrderId();
        ShopOrder.Status getStatus();
        ShopOrder.Method getPaymentMethod();
        BigDecimal getTotalAmount();
        Instant getCreatedAt();
    }

    @Query(value = """
            select o.id as orderId, o.status as status, o.paymentMethod as paymentMethod,
                   o.totalAmount as totalAmount, o.createdAt as createdAt
            from ShopOrder o where o.customer.customerId = :customerId
            order by o.createdAt desc, o.id desc
            """, countQuery = "select count(o) from ShopOrder o where o.customer.customerId = :customerId")
    Page<OrderView> findOrderHistory(@Param("customerId") Long customerId, Pageable pageable);

    boolean existsByEmailIgnoreCaseAndDeletedAtIsNull(String email);

    Optional<Customer> findByEmailIgnoreCaseAndDeletedAtIsNull(String email);

    @Query("""
            select c from Customer c where c.status = 'ACTIVE' and c.deletedAt is null
            and (:keyword = '' or locate(lower(:keyword), lower(c.fullName)) > 0
                or locate(lower(:keyword), lower(c.email)) > 0)
            """)
    Page<Customer> findNotificationRecipients(@Param("keyword") String keyword, Pageable pageable);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select c from Customer c where lower(c.email) = lower(:email) and c.deletedAt is null")
    Optional<Customer> findForProfileUpdate(@Param("email") String email);
}
