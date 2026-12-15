package com.bookstore.voucher;

import com.bookstore.common.exception.BusinessException;
import com.bookstore.staff.Admin;
import com.bookstore.staff.AdminRepository;
import com.bookstore.staff.Staff;
import com.bookstore.staff.StaffRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Locale;

@Service
public class VoucherService {

    private static final String TYPE_PERCENTAGE = "PERCENTAGE";
    private static final String TYPE_FIXED_AMOUNT = "FIXED_AMOUNT";
    private static final String STATUS_ACTIVE = "ACTIVE";
    private static final String STATUS_INACTIVE = "INACTIVE";

    private final VoucherRepository voucherRepository;
    private final AdminRepository adminRepository;
    private final StaffRepository staffRepository;

    public VoucherService(
            VoucherRepository voucherRepository,
            AdminRepository adminRepository,
            StaffRepository staffRepository) {
        this.voucherRepository = voucherRepository;
        this.adminRepository = adminRepository;
        this.staffRepository = staffRepository;
    }

    // ==================== CUSTOMER (UC-15) ====================

    // UC-15: View Available Vouchers (optional filter by orderAmount)
    @Transactional(readOnly = true)
    public List<VoucherResponse> getAvailableVouchers(BigDecimal orderAmount) {
        if (orderAmount != null && orderAmount.compareTo(BigDecimal.ZERO) < 0) {
            throw new BusinessException("Giá trị đơn hàng không hợp lệ", HttpStatus.BAD_REQUEST);
        }
        LocalDateTime now = LocalDateTime.now();
        return voucherRepository.findAvailableVouchers(now)
                .stream()
                .filter(voucher -> orderAmount == null
                        || voucher.getMinOrderValue().compareTo(orderAmount) <= 0)
                .map(voucher -> toResponse(voucher, now, false))
                .toList();
    }

    // ==================== ADMIN / STAFF (UC-29) ====================

    // UC-29.1: View Vouchers
    @Transactional(readOnly = true)
    public List<VoucherResponse> getAdminVouchers(String status, String keyword) {
        String normalizedStatus = normalizeFilter(status);
        if (normalizedStatus != null) {
            normalizedStatus = normalizedStatus.toUpperCase(Locale.ROOT);
            if (!STATUS_ACTIVE.equals(normalizedStatus) && !STATUS_INACTIVE.equals(normalizedStatus)) {
                throw new BusinessException(
                        "Trạng thái lọc không hợp lệ (chỉ nhận ACTIVE hoặc INACTIVE)",
                        HttpStatus.BAD_REQUEST);
            }
        }

        String normalizedKeyword = normalizeFilter(keyword);
        String lowerKeyword = normalizedKeyword == null ? null : normalizedKeyword.toLowerCase(Locale.ROOT);
        String finalStatus = normalizedStatus;
        LocalDateTime now = LocalDateTime.now();

        return voucherRepository.findByDeletedAtIsNullOrderByVoucherIdDesc()
                .stream()
                .filter(v -> finalStatus == null || finalStatus.equalsIgnoreCase(v.getStatus()))
                .filter(v -> lowerKeyword == null
                        || (v.getCode() != null && v.getCode().toLowerCase(Locale.ROOT).contains(lowerKeyword))
                        || (v.getName() != null && v.getName().toLowerCase(Locale.ROOT).contains(lowerKeyword)))
                .map(voucher -> toResponse(voucher, now, true))
                .toList();
    }

    // UC-29.2: View Voucher Details
    @Transactional(readOnly = true)
    public VoucherResponse getAdminVoucherDetail(Long voucherId) {
        Voucher voucher = voucherRepository.findByVoucherIdAndDeletedAtIsNull(voucherId)
                .orElseThrow(() -> new BusinessException("Không tìm thấy mã giảm giá", HttpStatus.NOT_FOUND));
        return toResponse(voucher, LocalDateTime.now(), true);
    }

    // UC-29.3: Create Voucher
    @Transactional
    public VoucherResponse createVoucher(String actorEmail, CreateVoucherRequest request) {
        Admin creatorAdmin = resolveCreatorAdmin(actorEmail);

        String normalizedCode = request.code().trim().toUpperCase(Locale.ROOT);
        if (voucherRepository.existsByCodeIgnoreCase(normalizedCode)) {
            throw new BusinessException("Mã voucher '" + normalizedCode + "' đã tồn tại", HttpStatus.CONFLICT);
        }

        String normalizedType = request.discountType().trim().toUpperCase(Locale.ROOT);
        if (!TYPE_PERCENTAGE.equals(normalizedType) && !TYPE_FIXED_AMOUNT.equals(normalizedType)) {
            throw new BusinessException("Loại giảm giá phải là PERCENTAGE hoặc FIXED_AMOUNT", HttpStatus.BAD_REQUEST);
        }

        if (TYPE_PERCENTAGE.equals(normalizedType)
                && request.discountValue().compareTo(BigDecimal.valueOf(100)) > 0) {
            throw new BusinessException("Phần trăm giảm giá không được vượt quá 100%", HttpStatus.BAD_REQUEST);
        }

        if (!request.endsAt().isAfter(request.startsAt())) {
            throw new BusinessException("Thời gian kết thúc phải sau thời gian bắt đầu", HttpStatus.BAD_REQUEST);
        }

        String normalizedStatus = STATUS_ACTIVE;
        if (request.status() != null && !request.status().isBlank()) {
            normalizedStatus = request.status().trim().toUpperCase(Locale.ROOT);
            if (!STATUS_ACTIVE.equals(normalizedStatus) && !STATUS_INACTIVE.equals(normalizedStatus)) {
                throw new BusinessException("Trạng thái voucher phải là ACTIVE hoặc INACTIVE", HttpStatus.BAD_REQUEST);
            }
        }

        Voucher voucher = new Voucher();
        voucher.setCode(normalizedCode);
        voucher.setName(request.name().trim());
        voucher.setDiscountType(normalizedType);
        voucher.setDiscountValue(request.discountValue());
        voucher.setMinOrderValue(request.minOrderValue());
        voucher.setMaxDiscount(TYPE_PERCENTAGE.equals(normalizedType) ? request.maxDiscount() : null);
        voucher.setUsageLimit(request.usageLimit());
        voucher.setStartsAt(request.startsAt());
        voucher.setEndsAt(request.endsAt());
        voucher.setStatus(normalizedStatus);
        voucher.setCreatedBy(creatorAdmin);

        Voucher saved = voucherRepository.save(voucher);
        return toResponse(saved, LocalDateTime.now(), true);
    }

    // UC-29.4: Delete Voucher (Soft Delete)
    @Transactional
    public void deleteVoucher(Long voucherId) {
        Voucher voucher = voucherRepository.findByVoucherIdAndDeletedAtIsNull(voucherId)
                .orElseThrow(() -> new BusinessException("Không tìm thấy mã giảm giá để xóa", HttpStatus.NOT_FOUND));
        voucher.setDeletedAt(LocalDateTime.now());
        voucher.setStatus(STATUS_INACTIVE);
        voucherRepository.save(voucher);
    }

    // Toggle voucher status (ACTIVE <-> INACTIVE)
    @Transactional
    public VoucherResponse updateVoucherStatus(Long voucherId, UpdateVoucherStatusRequest request) {
        Voucher voucher = voucherRepository.findByVoucherIdAndDeletedAtIsNull(voucherId)
                .orElseThrow(() -> new BusinessException("Không tìm thấy mã giảm giá", HttpStatus.NOT_FOUND));

        String normalizedStatus = request.status().trim().toUpperCase(Locale.ROOT);
        if (!STATUS_ACTIVE.equals(normalizedStatus) && !STATUS_INACTIVE.equals(normalizedStatus)) {
            throw new BusinessException("Trạng thái voucher phải là ACTIVE hoặc INACTIVE", HttpStatus.BAD_REQUEST);
        }

        voucher.setStatus(normalizedStatus);
        Voucher saved = voucherRepository.save(voucher);
        return toResponse(saved, LocalDateTime.now(), true);
    }

    private Admin resolveCreatorAdmin(String actorEmail) {
        return adminRepository.findByEmailIgnoreCaseAndDeletedAtIsNull(actorEmail)
                .orElseGet(() -> {
                    Staff staff = staffRepository.findByEmailIgnoreCaseAndDeletedAtIsNull(actorEmail)
                            .orElseThrow(() -> new BusinessException(
                                    "Không tìm thấy tài khoản quản trị hoặc nhân viên",
                                    HttpStatus.FORBIDDEN));
                    return staff.getManagedByAdmin();
                });
    }

    private boolean isVoucherCurrentlyUsable(Voucher voucher, LocalDateTime now) {
        return voucher.getDeletedAt() == null
                && STATUS_ACTIVE.equals(voucher.getStatus())
                && !now.isBefore(voucher.getStartsAt())
                && !now.isAfter(voucher.getEndsAt());
    }

    private String normalizeFilter(String value) {
        if (value == null || value.isBlank()) {
            return null;
        }
        return value.trim();
    }

    private VoucherResponse toResponse(Voucher voucher, LocalDateTime now, boolean includeAdminMeta) {
        return new VoucherResponse(
                voucher.getVoucherId(),
                voucher.getCode(),
                voucher.getName(),
                voucher.getDiscountType(),
                voucher.getDiscountValue(),
                voucher.getMinOrderValue(),
                voucher.getMaxDiscount(),
                voucher.getUsageLimit(),
                voucher.getStartsAt(),
                voucher.getEndsAt(),
                voucher.getStatus(),
                includeAdminMeta && voucher.getCreatedBy() != null ? voucher.getCreatedBy().getAdminId() : null,
                includeAdminMeta && voucher.getCreatedBy() != null ? voucher.getCreatedBy().getEmail() : null,
                isVoucherCurrentlyUsable(voucher, now));
    }
}
