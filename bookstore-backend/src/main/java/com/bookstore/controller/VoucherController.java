package com.bookstore.controller;
import com.bookstore.dto.request.ApplyVoucherRequest;
import com.bookstore.dto.request.CreateVoucherRequest;
import com.bookstore.dto.request.UpdateVoucherStatusRequest;
import com.bookstore.dto.response.ApplyVoucherResponse;
import com.bookstore.dto.response.VoucherResponse;
import com.bookstore.service.VoucherService;

import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.util.List;

@RestController
public class VoucherController {

    private final VoucherService voucherService;

    public VoucherController(VoucherService voucherService) {
        this.voucherService = voucherService;
    }

    // ==================== CUSTOMER (UC-15, UC-16) ====================

    // UC-15: View Available Vouchers
    @GetMapping("/api/vouchers/available")
    public ResponseEntity<List<VoucherResponse>> getAvailableVouchers(
            Authentication authentication,
            @RequestParam(required = false) BigDecimal orderAmount) {
        String customerEmail = null;
        if (authentication != null && authentication.getAuthorities().stream()
                .anyMatch(a -> "ROLE_CUSTOMER".equals(a.getAuthority()))) {
            customerEmail = authentication.getName();
        }
        return ResponseEntity.ok(voucherService.getAvailableVouchers(orderAmount, customerEmail));
    }

    // UC-16: Save Vouchers
    @PostMapping("/api/vouchers/{voucherId}/save")
    public ResponseEntity<VoucherResponse> saveVoucher(
            Authentication authentication,
            @PathVariable Long voucherId) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(voucherService.saveVoucher(authentication.getName(), voucherId));
    }

    // UC-17: View Saved Vouchers
    @GetMapping("/api/vouchers/saved")
    public ResponseEntity<List<VoucherResponse>> getSavedVouchers(Authentication authentication) {
        return ResponseEntity.ok(voucherService.getSavedVouchers(authentication.getName()));
    }

    // UC-18: Apply Vouchers
    @PostMapping("/api/vouchers/apply")
    public ResponseEntity<ApplyVoucherResponse> applyVoucher(
            Authentication authentication,
            @Valid @RequestBody ApplyVoucherRequest request) {
        return ResponseEntity.ok(voucherService.applyVoucher(authentication.getName(), request));
    }

    // ==================== ADMIN / STAFF (UC-29) ====================

    // UC-29.1: View Vouchers
    @GetMapping("/api/admin/vouchers")
    public ResponseEntity<List<VoucherResponse>> getAdminVouchers(
            @RequestParam(required = false) String status,
            @RequestParam(required = false) String keyword) {
        return ResponseEntity.ok(voucherService.getAdminVouchers(status, keyword));
    }

    // UC-29.2: View Voucher Details
    @GetMapping("/api/admin/vouchers/{voucherId}")
    public ResponseEntity<VoucherResponse> getAdminVoucherDetail(@PathVariable Long voucherId) {
        return ResponseEntity.ok(voucherService.getAdminVoucherDetail(voucherId));
    }

    // UC-29.3: Create Voucher
    @PostMapping("/api/admin/vouchers")
    public ResponseEntity<VoucherResponse> createVoucher(
            Authentication authentication,
            @Valid @RequestBody CreateVoucherRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(voucherService.createVoucher(authentication.getName(), request));
    }

    // UC-29.4: Delete Voucher
    @DeleteMapping("/api/admin/vouchers/{voucherId}")
    public ResponseEntity<Void> deleteVoucher(@PathVariable Long voucherId) {
        voucherService.deleteVoucher(voucherId);
        return ResponseEntity.noContent().build();
    }

    // Toggle Voucher Status (ACTIVE <-> INACTIVE)
    @PatchMapping("/api/admin/vouchers/{voucherId}/status")
    public ResponseEntity<VoucherResponse> updateVoucherStatus(
            @PathVariable Long voucherId,
            @Valid @RequestBody UpdateVoucherStatusRequest request) {
        return ResponseEntity.ok(voucherService.updateVoucherStatus(voucherId, request));
    }
}
