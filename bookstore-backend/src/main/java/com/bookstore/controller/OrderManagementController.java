package com.bookstore.controller;
import com.bookstore.dto.request.OrderStatusRequest;
import com.bookstore.dto.response.OrderManagementResponse;
import com.bookstore.service.OrderManagementService;

import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api")
public class OrderManagementController {
    private final OrderManagementService management;

    public OrderManagementController(OrderManagementService management) {
        this.management = management;
    }

    @GetMapping({"/staff/orders", "/admin/orders"})
    public ResponseEntity<OrderManagementResponse.Page> list(Authentication actor,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "") String keyword, @RequestParam(defaultValue = "") String status) {
        return ResponseEntity.ok(management.list(actor, page, keyword, status));
    }
    @GetMapping({"/staff/orders/{id}", "/admin/orders/{id}"})
    public ResponseEntity<OrderManagementResponse.Detail> detail(Authentication actor, @PathVariable Long id) {
        return ResponseEntity.ok(management.detail(actor, id));
    }
    @PatchMapping({"/staff/orders/{id}/status", "/admin/orders/{id}/status"})
    public ResponseEntity<OrderManagementResponse.Detail> update(Authentication actor, @PathVariable Long id,
            @Valid @RequestBody OrderStatusRequest request) {
        return ResponseEntity.ok(management.update(actor, id, request));
    }
}
