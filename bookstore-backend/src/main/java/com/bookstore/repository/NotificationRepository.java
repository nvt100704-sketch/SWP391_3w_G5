package com.bookstore.repository;

import com.bookstore.entity.CustomerNotification;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import java.time.LocalDateTime;
import java.util.Set;

public interface NotificationRepository extends JpaRepository<CustomerNotification, Long> {

    Page<CustomerNotification> findByRecipientCustomerId(Long recipientId, Pageable pageable);

    long countByRecipientCustomerIdAndReadAtIsNull(Long recipientId);

    @Modifying
    @Query("""
            update CustomerNotification n
            set n.readAt = :readAt
            where n.recipient.customerId = :recipientId
              and n.notificationId in :ids
              and n.readAt is null
            """)
    void markRead(Long recipientId, Set<Long> ids, LocalDateTime readAt);

    @EntityGraph(attributePaths = {"recipient", "creator"})
    Page<CustomerNotification> findByCreatorIsNotNull(Pageable pageable);

    String INSERT_FOR_ACTIVE_CUSTOMERS = """
            insert into notifications (recipient_id, created_by, title, message, created_at)
            select c.customer_id, :staffId, :title, :message, :createdAt
            from customers c
            where c.status = 'ACTIVE' and c.deleted_at is null
            """;

    @Modifying
    @Query(value = INSERT_FOR_ACTIVE_CUSTOMERS, nativeQuery = true)
    int insertForAllActiveCustomers(Long staffId, String title, String message, LocalDateTime createdAt);

    @Modifying
    @Query(value = INSERT_FOR_ACTIVE_CUSTOMERS + " and c.customer_id in (:recipientIds)", nativeQuery = true)
    int insertForSelectedCustomers(Long staffId, String title, String message, LocalDateTime createdAt,
                                   Set<Long> recipientIds);

    @Modifying
    @Query("delete from CustomerNotification n where n.notificationId = :id and n.creator is not null")
    int deleteStaffNotification(Long id);
}
