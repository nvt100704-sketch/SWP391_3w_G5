package com.bookstore.controller;
import com.bookstore.dto.request.CreateNotificationRequest;
import com.bookstore.service.NotificationService;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.security.Principal;
import java.util.Set;

import static com.bookstore.dto.response.NotificationResponse.*;

@RestController
@RequestMapping("/api")
public class NotificationController {

    private final NotificationService notifications;

    public NotificationController(NotificationService notifications) {
        this.notifications = notifications;
    }

    @GetMapping("/customer/notifications")
    public Paged<InboxItem> inbox(Principal customer, @RequestParam(defaultValue = "0") int page) {
        return notifications.inbox(customer.getName(), page);
    }

    @GetMapping("/customer/notifications/unread-count")
    public UnreadCount unreadCount(Principal customer) {
        return notifications.unreadCount(customer.getName());
    }

    @PatchMapping("/customer/notifications/read")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void markRead(Principal customer, @Valid @RequestBody ReadRequest request) {
        notifications.markRead(customer.getName(), request.notificationIds());
    }

    public record ReadRequest(@NotEmpty @Size(max = 1000) Set<@NotNull @Positive Long> notificationIds) {}

    @GetMapping("/staff/notifications")
    public Paged<StaffItem> list(Principal staff, @RequestParam(defaultValue = "0") int page) {
        return notifications.list(staff.getName(), page);
    }

    @GetMapping("/staff/notifications/recipients")
    public Paged<Recipient> recipients(Principal staff, @RequestParam(defaultValue = "") String keyword,
                                       @RequestParam(defaultValue = "0") int page) {
        return notifications.recipients(staff.getName(), keyword, page);
    }

    @PostMapping("/staff/notifications")
    @ResponseStatus(HttpStatus.CREATED)
    public Sent send(Principal staff, @Valid @RequestBody CreateNotificationRequest request) {
        return notifications.send(staff.getName(), request);
    }

    @DeleteMapping("/staff/notifications/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(Principal staff, @PathVariable Long id) {
        notifications.delete(staff.getName(), id);
    }
}
