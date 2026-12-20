package com.bookstore.notification;

import com.bookstore.customer.Customer;
import com.bookstore.staff.Staff;
import jakarta.persistence.*;

import java.time.LocalDateTime;

@Entity
@Table(name = "notifications")
class CustomerNotification {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "notification_id")
    private Long notificationId;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "recipient_id", nullable = false)
    private Customer recipient;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "created_by")
    private Staff creator;

    @Column(nullable = false, length = 200)
    private String title;

    @Column(nullable = false, columnDefinition = "text")
    private String message;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt;

    @Column(name = "read_at")
    private LocalDateTime readAt;

    protected CustomerNotification() {}

    Long getNotificationId() { return notificationId; }
    Customer getRecipient() { return recipient; }
    Staff getCreator() { return creator; }
    String getTitle() { return title; }
    String getMessage() { return message; }
    LocalDateTime getCreatedAt() { return createdAt; }
    LocalDateTime getReadAt() { return readAt; }
}
