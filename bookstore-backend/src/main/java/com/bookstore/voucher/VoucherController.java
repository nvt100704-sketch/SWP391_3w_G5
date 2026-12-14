package com.bookstore.voucher;

import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/admin/vouchers")
public class VoucherController {

    private final VoucherService voucherService;

    public VoucherController(VoucherService voucherService) {
        this.voucherService = voucherService;
    }

    // UC-29.1: View Vouchers
    @GetMapping
    public ResponseEntity<List<VoucherResponse>> getAdminVouchers(
            @RequestParam(required = false) String status,
            @RequestParam(required = false) String keyword
    ) {
        return ResponseEntity.ok(voucherService.getAdminVouchers(status, keyword));
    }

    // UC-29.2: View Voucher Details
    @GetMapping("/{voucherId}")
    public ResponseEntity<VoucherResponse> getAdminVoucherDetail(@PathVariable Long voucherId) {
        return ResponseEntity.ok(voucherService.getAdminVoucherDetail(voucherId));
    }

    // UC-29.3: Create Voucher
    @PostMapping
    public ResponseEntity<VoucherResponse> createVoucher(
            Authentication authentication,
            @Valid @RequestBody CreateVoucherRequest request
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(voucherService.createVoucher(authentication.getName(), request));
    }

    // UC-29.4: Delete Voucher
    @DeleteMapping("/{voucherId}")
    public ResponseEntity<Void> deleteVoucher(@PathVariable Long voucherId) {
        voucherService.deleteVoucher(voucherId);
        return ResponseEntity.noContent().build();
    }
}
