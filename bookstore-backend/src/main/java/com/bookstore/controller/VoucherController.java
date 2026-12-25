package com.bookstore.controller;

import com.bookstore.dto.request.ApplyVoucherRequest;
import com.bookstore.dto.request.CreateVoucherRequest;
import com.bookstore.dto.request.UpdateVoucherRequest;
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

    // ==================== CUSTOMER (UC-15, UC-16, UC-17, UC-18) ====================

    // UC-15: Xem danh sách mã giảm giá đang khả dụng (có thể lọc theo orderAmount)
    @GetMapping("/api/vouchers/available")
    public ResponseEntity<List<VoucherResponse>> getAvailableVouchers(
            Authentication authentication,
            @RequestParam(required = false) BigDecimal orderAmount
    ) {
        String customerEmail = extractCustomerEmail(authentication);
        return ResponseEntity.ok(voucherService.getAvailableVouchers(orderAmount, customerEmail));
    }

    // UC-16: Lưu mã giảm giá vào ví
    @PostMapping("/api/vouchers/{voucherId}/save")
    public ResponseEntity<VoucherResponse> saveVoucher(
            Authentication authentication,
            @PathVariable Long voucherId
    ) {
        VoucherResponse saved = voucherService.saveVoucher(authentication.getName(), voucherId);
        return ResponseEntity.status(HttpStatus.CREATED).body(saved);
    }

    // UC-17: Xem danh sách mã giảm giá đã lưu trong ví
    @GetMapping("/api/vouchers/saved")
    public ResponseEntity<List<VoucherResponse>> getSavedVouchers(Authentication authentication) {
        return ResponseEntity.ok(voucherService.getSavedVouchers(authentication.getName()));
    }

    // UC-18: Áp dụng mã giảm giá (xem trước số tiền giảm trên giỏ hàng / thanh toán)
    @PostMapping("/api/vouchers/apply")
    public ResponseEntity<ApplyVoucherResponse> applyVoucher(
            Authentication authentication,
            @Valid @RequestBody ApplyVoucherRequest request
    ) {
        return ResponseEntity.ok(voucherService.applyVoucher(authentication.getName(), request));
    }

    // ==================== ADMIN / STAFF (UC-28) ====================

    // UC-28.1: Xem và lọc danh sách mã giảm giá
    @GetMapping("/api/admin/vouchers")
    public ResponseEntity<List<VoucherResponse>> getAdminVouchers(
            @RequestParam(required = false) String status,
            @RequestParam(required = false) String keyword
    ) {
        return ResponseEntity.ok(voucherService.getAdminVouchers(status, keyword));
    }

    // UC-28.2: Xem chi tiết 1 mã giảm giá
    @GetMapping("/api/admin/vouchers/{voucherId}")
    public ResponseEntity<VoucherResponse> getAdminVoucherDetail(@PathVariable Long voucherId) {
        return ResponseEntity.ok(voucherService.getAdminVoucherDetail(voucherId));
    }

    // UC-28.3: Tạo mã giảm giá mới
    @PostMapping("/api/admin/vouchers")
    public ResponseEntity<VoucherResponse> createVoucher(
            Authentication authentication,
            @Valid @RequestBody CreateVoucherRequest request
    ) {
        VoucherResponse created = voucherService.createVoucher(authentication.getName(), request);
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }

    // Chỉnh sửa thông tin mã giảm giá
    @PutMapping("/api/admin/vouchers/{voucherId}")
    public ResponseEntity<VoucherResponse> updateVoucher(
            @PathVariable Long voucherId,
            @Valid @RequestBody UpdateVoucherRequest request
    ) {
        return ResponseEntity.ok(voucherService.updateVoucher(voucherId, request));
    }

    // UC-28.4: Xóa mềm mã giảm giá
    @DeleteMapping("/api/admin/vouchers/{voucherId}")
    public ResponseEntity<Void> deleteVoucher(@PathVariable Long voucherId) {
        voucherService.deleteVoucher(voucherId);
        return ResponseEntity.noContent().build();
    }

    // Bật / tắt nhanh trạng thái mã giảm giá (ACTIVE <-> INACTIVE)
    @PatchMapping("/api/admin/vouchers/{voucherId}/status")
    public ResponseEntity<VoucherResponse> updateVoucherStatus(
            @PathVariable Long voucherId,
            @Valid @RequestBody UpdateVoucherStatusRequest request
    ) {
        return ResponseEntity.ok(voucherService.updateVoucherStatus(voucherId, request));
    }

    private String extractCustomerEmail(Authentication authentication) {
        if (authentication == null) {
            return null;
        }
        boolean isCustomer = authentication.getAuthorities().stream()
                .anyMatch(authority -> "ROLE_CUSTOMER".equals(authority.getAuthority()));
        return isCustomer ? authentication.getName() : null;
    }
}
