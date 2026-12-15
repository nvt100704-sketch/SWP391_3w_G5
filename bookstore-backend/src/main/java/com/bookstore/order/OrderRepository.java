package com.bookstore.order;

import jakarta.persistence.LockModeType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.*;
import org.springframework.data.repository.query.Param;
import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface OrderRepository extends JpaRepository<ShopOrder, Long> {
    Page<ShopOrder> findByCustomerCustomerId(Long customerId, Pageable page);
    Optional<ShopOrder> findByIdAndCustomerCustomerId(Long id, Long customerId);
    boolean existsByCustomerCustomerIdAndStatusIn(Long customerId, Collection<ShopOrder.Status> statuses);

    @Query("select o from ShopOrder o where (:status is null or o.status = :status) and (lower(o.recipientName) like lower(:pattern) escape '!' or o.recipientPhone like :pattern escape '!' or o.id = :id)")
    Page<ShopOrder> searchManaged(@Param("status") ShopOrder.Status status, @Param("pattern") String pattern, @Param("id") Long id, Pageable page);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select o from ShopOrder o where o.id = :id")
    Optional<ShopOrder> findForUpdate(@Param("id") Long id);

    @Query("select o.id from ShopOrder o where o.status = :status and o.createdAt <= :cutoff order by o.createdAt, o.id")
    List<Long> findExpiredIds(@Param("status") ShopOrder.Status status, @Param("cutoff") Instant cutoff, Pageable page);
}
