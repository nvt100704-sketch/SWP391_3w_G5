package com.bookstore.repository;

import com.bookstore.entity.ShopOrder;

import jakarta.persistence.LockModeType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.*;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.time.LocalDateTime;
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

    @Query("""
            select o.id from ShopOrder o
            where o.status = :status
              and o.createdAt <= :cutoff
            order by o.createdAt, o.id
            """)
    List<Long> findExpiredIds(@Param("status") ShopOrder.Status status, @Param("cutoff") Instant cutoff, Pageable page);

    @Query("""
            select count(o) from ShopOrder o
            where o.voucher.voucherId = :voucherId
              and o.status not in :excludedStatuses
            """)
    long countActiveVoucherUsage(@Param("voucherId") Long voucherId,
            @Param("excludedStatuses") Collection<ShopOrder.Status> excludedStatuses);

    @Query("""
            select count(o) from ShopOrder o
            where o.customer.customerId = :customerId
              and o.voucher.voucherId = :voucherId
              and o.status not in :excludedStatuses
            """)
    long countCustomerVoucherUsage(
            @Param("customerId") Long customerId,
            @Param("voucherId") Long voucherId,
            @Param("excludedStatuses") Collection<ShopOrder.Status> excludedStatuses);

    @Query("""
            select o.voucher.voucherId, count(o) from ShopOrder o
            where o.customer.customerId = :customerId
              and o.voucher is not null
              and o.status not in :excludedStatuses
            group by o.voucher.voucherId
            """)
    List<Object[]> countCustomerVoucherUsageGrouped(
            @Param("customerId") Long customerId,
            @Param("excludedStatuses") Collection<ShopOrder.Status> excludedStatuses);

    @Query(value = """
            SELECT
                COALESCE(SUM(CASE WHEN o.status = 'DELIVERED' THEN o.total_amount ELSE 0 END), 0) AS totalRevenue,
                COUNT(*) AS totalOrders,
                COALESCE(SUM(CASE WHEN o.status = 'DELIVERED' THEN 1 ELSE 0 END), 0) AS completedOrders,
                COALESCE(SUM(CASE WHEN o.status = 'CANCELED' THEN 1 ELSE 0 END), 0) AS cancelledOrders
            FROM orders o
            WHERE o.created_at >= :start AND o.created_at < :end
            """, nativeQuery = true)
    Object[] fetchSalesSummary(@Param("start") LocalDateTime start, @Param("end") LocalDateTime end);

    @Query(value = """
            SELECT
                o.created_at,
                o.total_amount
            FROM orders o
            WHERE o.status = 'DELIVERED'
              AND o.created_at >= :start AND o.created_at < :end
            ORDER BY o.created_at ASC
            """, nativeQuery = true)
    List<Object[]> fetchDeliveredOrdersForDailyRevenue(@Param("start") LocalDateTime start, @Param("end") LocalDateTime end);

    @Query(value = """
            SELECT
                oi.product_id,
                oi.product_name_snapshot,
                COALESCE(SUM(oi.quantity), 0) AS quantitySold,
                COALESCE(SUM(oi.quantity * oi.unit_price), 0) AS revenue
            FROM order_items oi
            JOIN orders o ON o.order_id = oi.order_id
            WHERE o.status = 'DELIVERED'
              AND o.created_at >= :start AND o.created_at < :end
            GROUP BY oi.product_id, oi.product_name_snapshot
            ORDER BY quantitySold DESC
            LIMIT 5
            """, nativeQuery = true)
    List<Object[]> fetchTopProducts(@Param("start") LocalDateTime start, @Param("end") LocalDateTime end);

    @Query(value = "SELECT COUNT(*) FROM products WHERE status = 'ACTIVE' AND deleted_at IS NULL", nativeQuery = true)
    long countActiveProducts();

    @Query(value = "SELECT COUNT(*) FROM customers WHERE deleted_at IS NULL", nativeQuery = true)
    long countTotalCustomers();
}
