package com.bookstore.controller;
import com.bookstore.dto.request.CreateReceiptRequest;
import com.bookstore.dto.request.ReviewReceiptRequest;
import com.bookstore.dto.response.InventoryResponse;
import com.bookstore.dto.response.MovementResponse;
import com.bookstore.dto.response.ReceiptResponse;
import com.bookstore.entity.InventoryMovement;
import com.bookstore.entity.InventoryReceipt;
import com.bookstore.service.InventoryService;

import jakarta.validation.Valid;
import org.springframework.data.domain.Page;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import java.time.LocalDate;

@RestController
@RequestMapping("/api/inventory")
public class InventoryController {
    private final InventoryService service;

    public InventoryController(InventoryService service) {
        this.service = service;
    }

    private boolean admin(Authentication auth) {
        return auth.getAuthorities().stream().anyMatch(role -> role.getAuthority().equals("ROLE_ADMIN"));
    }

    @GetMapping
    public Page<InventoryResponse> list(@RequestParam(defaultValue = "") String keyword,
            @RequestParam(defaultValue = "ALL") String filter, @RequestParam(defaultValue = "0") int page) {
        return service.list(keyword, filter, page);
    }

    @PostMapping("/receipts")
    @ResponseStatus(HttpStatus.CREATED)
    public Long create(@Valid @RequestBody CreateReceiptRequest request, Authentication auth) {
        return service.create(request, auth.getName(), admin(auth));
    }

    @GetMapping("/receipts")
    public Page<ReceiptResponse> receipts(@RequestParam(defaultValue = "") String keyword,
            @RequestParam(required = false) InventoryReceipt.Status status,
            @RequestParam(defaultValue = "0") int page, Authentication auth) {
        return service.receipts(keyword, status, page, auth.getName(), admin(auth));
    }

    @GetMapping("/receipts/{id}")
    public ReceiptResponse detail(@PathVariable Long id, Authentication auth) {
        return service.detail(id, auth.getName(), admin(auth));
    }

    @PatchMapping("/receipts/{id}/cancel")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void cancel(@PathVariable Long id, Authentication auth) {
        service.cancel(id, auth.getName(), admin(auth));
    }

    @PatchMapping("/receipts/{id}/review")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void review(@PathVariable Long id, @Valid @RequestBody ReviewReceiptRequest request, Authentication auth) {
        service.review(id, request, auth.getName());
    }

    @GetMapping("/movements")
    public Page<MovementResponse> history(@RequestParam(defaultValue = "") String keyword,
            @RequestParam(required = false) InventoryMovement.Type type,
            @RequestParam(required = false) Long receiptId, @RequestParam(required = false) Long orderId,
            @RequestParam(required = false) String orderCode,
            @RequestParam(defaultValue = "1900-01-01") LocalDate start, @RequestParam(defaultValue = "9999-12-30") LocalDate end,
            @RequestParam(defaultValue = "0") int page, Authentication auth) {
        return service.history(keyword, type, receiptId, orderId, orderCode, start, end, page, auth.getName(), admin(auth));
    }
}
