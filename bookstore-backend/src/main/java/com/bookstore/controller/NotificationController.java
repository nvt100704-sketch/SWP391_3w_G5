package com.bookstore.controller;

import com.bookstore.dto.request.CreateNotificationRequest;
import com.bookstore.dto.request.MarkNotificationsReadRequest;
import com.bookstore.dto.response.NotificationResponse.*;
import com.bookstore.service.NotificationService;

import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.security.Principal;

@RestController
@RequestMapping("/api")
public class NotificationController {

    private final NotificationService notificationService;

    public NotificationController(NotificationService notificationService) {
        this.notificationService = notificationService;
    }

    @GetMapping("/customer/notifications")
    public Paged<InboxItem> inbox(Principal customer, @RequestParam(defaultValue = "0") int page) {
        return notificationService.inbox(customer.getName(), page);
    }

    @GetMapping("/customer/notifications/unread-count")
    public UnreadCount unreadCount(Principal customer) {
        return notificationService.unreadCount(customer.getName());
    }

    @PatchMapping("/customer/notifications/read")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void markRead(Principal customer, @Valid @RequestBody MarkNotificationsReadRequest request) {
        notificationService.markRead(customer.getName(), request.notificationIds());
    }

    @GetMapping("/staff/notifications")
    public Paged<StaffItem> list(Principal staff, @RequestParam(defaultValue = "0") int page) {
        return notificationService.list(staff.getName(), page);
    }

    @GetMapping("/staff/notifications/recipients")
    public Paged<Recipient> recipients(Principal staff, @RequestParam(defaultValue = "") String keyword,
                                       @RequestParam(defaultValue = "0") int page) {
        return notificationService.recipients(staff.getName(), keyword, page);
    }

    @PostMapping("/staff/notifications")
    @ResponseStatus(HttpStatus.CREATED)
    public Sent send(Principal staff, @Valid @RequestBody CreateNotificationRequest request) {
        return notificationService.send(staff.getName(), request);
    }

    @DeleteMapping("/staff/notifications/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(Principal staff, @PathVariable Long id) {
        notificationService.delete(staff.getName(), id);
    }
}
