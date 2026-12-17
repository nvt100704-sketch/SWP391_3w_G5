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

public interface OrderRepository extends JpaRepository<ShopOrder, Long>, JpaSpecificationExecutor<ShopOrder> {
    Page<ShopOrder> findByCustomerCustomerId(Long customerId, Pageable page);
    Optional<ShopOrder> findByIdAndCustomerCustomerId(Long id, Long customerId);
    boolean existsByCustomerCustomerIdAndStatusIn(Long customerId, Collection<ShopOrder.Status> statuses);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select o from ShopOrder o where o.id = :id")
    Optional<ShopOrder> findForUpdate(@Param("id") Long id);

    @Query("select o.id from ShopOrder o where o.status = :status and o.createdAt <= :cutoff order by o.createdAt, o.id")
    List<Long> findExpiredIds(@Param("status") ShopOrder.Status status, @Param("cutoff") Instant cutoff, Pageable page);

    @Query("select count(o) from ShopOrder o where o.voucher.voucherId = :voucherId and o.status not in :excludedStatuses")
    long countActiveVoucherUsage(@Param("voucherId") Long voucherId, @Param("excludedStatuses") Collection<ShopOrder.Status> excludedStatuses);

    @Query("select count(o) from ShopOrder o where o.customer.customerId = :customerId and o.voucher.voucherId = :voucherId and o.status not in :excludedStatuses")
    long countCustomerVoucherUsage(
            @Param("customerId") Long customerId,
            @Param("voucherId") Long voucherId,
            @Param("excludedStatuses") Collection<ShopOrder.Status> excludedStatuses);

    @Query("select o.voucher.voucherId, count(o) from ShopOrder o where o.customer.customerId = :customerId and o.voucher is not null and o.status not in :excludedStatuses group by o.voucher.voucherId")
    List<Object[]> countCustomerVoucherUsageGrouped(
            @Param("customerId") Long customerId,
            @Param("excludedStatuses") Collection<ShopOrder.Status> excludedStatuses);
}
