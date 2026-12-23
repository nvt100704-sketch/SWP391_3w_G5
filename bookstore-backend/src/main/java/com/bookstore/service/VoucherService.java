package com.bookstore.service;
import com.bookstore.dto.request.ApplyVoucherRequest;
import com.bookstore.dto.request.CreateVoucherRequest;
import com.bookstore.dto.request.UpdateVoucherStatusRequest;
import com.bookstore.dto.response.ApplyVoucherResponse;
import com.bookstore.dto.response.VoucherResponse;
import com.bookstore.entity.SavedVoucher;
import com.bookstore.entity.SavedVoucherId;
import com.bookstore.entity.Voucher;
import com.bookstore.repository.SavedVoucherRepository;
import com.bookstore.repository.VoucherRepository;

import com.bookstore.exception.BusinessException;
import com.bookstore.entity.Customer;
import com.bookstore.repository.CustomerRepository;
import com.bookstore.repository.OrderRepository;
import com.bookstore.entity.ShopOrder;
import com.bookstore.entity.Admin;
import com.bookstore.repository.AdminRepository;
import com.bookstore.entity.Staff;
import com.bookstore.repository.StaffRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.util.Collections;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

@Service
public class VoucherService {

    private static final String TYPE_PERCENTAGE = "PERCENTAGE";
    private static final String TYPE_FIXED_AMOUNT = "FIXED_AMOUNT";
    private static final String STATUS_ACTIVE = "ACTIVE";
    private static final String STATUS_INACTIVE = "INACTIVE";
    private static final Set<ShopOrder.Status> INACTIVE_VOUCHER_ORDER_STATUSES =
            Set.of(ShopOrder.Status.CANCELED, ShopOrder.Status.PAYMENT_EXPIRED);

    private final VoucherRepository voucherRepository;
    private final SavedVoucherRepository savedVoucherRepository;
    private final CustomerRepository customerRepository;
    private final AdminRepository adminRepository;
    private final StaffRepository staffRepository;
    private final OrderRepository orderRepository;

    public VoucherService(
            VoucherRepository voucherRepository,
            SavedVoucherRepository savedVoucherRepository,
            CustomerRepository customerRepository,
            AdminRepository adminRepository,
            StaffRepository staffRepository,
            OrderRepository orderRepository) {
        this.voucherRepository = voucherRepository;
        this.savedVoucherRepository = savedVoucherRepository;
        this.customerRepository = customerRepository;
        this.adminRepository = adminRepository;
        this.staffRepository = staffRepository;
        this.orderRepository = orderRepository;
    }

    // ==================== CUSTOMER (UC-15, UC-16) ====================

    // UC-15: View Available Vouchers (optional filter by orderAmount, marks saved for logged-in customer)
    @Transactional(readOnly = true)
    public List<VoucherResponse> getAvailableVouchers(BigDecimal orderAmount, String customerEmail) {
        if (orderAmount != null && orderAmount.compareTo(BigDecimal.ZERO) < 0) {
            throw new BusinessException("Giá trị đơn hàng không hợp lệ", HttpStatus.BAD_REQUEST);
        }

        LocalDateTime now = LocalDateTime.now();
        Set<Long> savedIds = Collections.emptySet();
        Map<Long, Long> customerUsageMap = Collections.emptyMap();
        if (customerEmail != null && !customerEmail.isBlank()) {
            Customer customer = customerRepository.findByEmailIgnoreCaseAndDeletedAtIsNull(customerEmail).orElse(null);
            if (customer != null) {
                savedIds = new HashSet<>(savedVoucherRepository.findSavedVoucherIdsByCustomerId(customer.getCustomerId()));
                customerUsageMap = loadCustomerUsageMap(customer.getCustomerId());
            }
        }

        Set<Long> finalSavedIds = savedIds;
        Map<Long, Long> finalCustomerUsageMap = customerUsageMap;
        return voucherRepository.findAvailableVouchers(now)
                .stream()
                .filter(voucher -> orderAmount == null
                        || voucher.getMinOrderValue().compareTo(orderAmount) <= 0)
                .map(voucher -> toResponse(
                        voucher,
                        finalSavedIds.contains(voucher.getVoucherId()),
                        null,
                        now,
                        false,
                        finalCustomerUsageMap.getOrDefault(voucher.getVoucherId(), 0L)))
                .toList();
    }

    // UC-16: Save Vouchers
    @Transactional
    public VoucherResponse saveVoucher(String customerEmail, Long voucherId) {
        Customer customer = customerRepository.findByEmailIgnoreCaseAndDeletedAtIsNull(customerEmail)
                .orElseThrow(() -> new BusinessException("Không tìm thấy tài khoản khách hàng", HttpStatus.NOT_FOUND));

        Voucher voucher = voucherRepository.findByVoucherIdAndDeletedAtIsNull(voucherId)
                .orElseThrow(() -> new BusinessException("Mã giảm giá không tồn tại", HttpStatus.NOT_FOUND));

        LocalDateTime now = LocalDateTime.now();
        if (!isVoucherCurrentlyUsable(voucher, now)) {
            throw new BusinessException("Mã giảm giá đã hết hạn hoặc không còn khả dụng", HttpStatus.BAD_REQUEST);
        }

        long customerUsedCount = orderRepository.countCustomerVoucherUsage(
                customer.getCustomerId(), voucherId, INACTIVE_VOUCHER_ORDER_STATUSES);
        if (customerUsedCount >= voucher.getUsageLimitPerCustomer()) {
            throw new BusinessException(perCustomerLimitReachedMessage(voucher), HttpStatus.BAD_REQUEST);
        }

        if (savedVoucherRepository.existsByIdCustomerIdAndIdVoucherId(customer.getCustomerId(), voucherId)) {
            throw new BusinessException("Bạn đã lưu mã giảm giá này rồi", HttpStatus.CONFLICT);
        }

        SavedVoucher savedVoucher = new SavedVoucher();
        savedVoucher.setId(new SavedVoucherId(customer.getCustomerId(), voucherId));
        savedVoucher.setCustomer(customer);
        savedVoucher.setVoucher(voucher);
        savedVoucher.setSavedAt(now);
        savedVoucherRepository.save(savedVoucher);

        return toResponse(voucher, true, now, now, false, customerUsedCount);
    }

    // UC-17: View Saved Vouchers
    @Transactional(readOnly = true)
    public List<VoucherResponse> getSavedVouchers(String customerEmail) {
        Customer customer = customerRepository.findByEmailIgnoreCaseAndDeletedAtIsNull(customerEmail)
                .orElseThrow(() -> new BusinessException("Không tìm thấy tài khoản khách hàng", HttpStatus.NOT_FOUND));

        LocalDateTime now = LocalDateTime.now();
        Map<Long, Long> customerUsageMap = loadCustomerUsageMap(customer.getCustomerId());
        return savedVoucherRepository.findSavedVouchersWithDetails(customer.getCustomerId())
                .stream()
                .map(sv -> toResponse(
                        sv.getVoucher(),
                        true,
                        sv.getSavedAt(),
                        now,
                        false,
                        customerUsageMap.getOrDefault(sv.getVoucher().getVoucherId(), 0L)))
                .toList();
    }

    // UC-18: Apply Vouchers
    @Transactional(readOnly = true)
    public ApplyVoucherResponse applyVoucher(String customerEmail, ApplyVoucherRequest request) {
        Customer customer = customerRepository.findByEmailIgnoreCaseAndDeletedAtIsNull(customerEmail)
                .orElseThrow(() -> new BusinessException("Không tìm thấy tài khoản khách hàng", HttpStatus.NOT_FOUND));

        String normalizedCode = request.code().trim().toUpperCase(Locale.ROOT);
        Voucher voucher = voucherRepository.findByCodeIgnoreCaseAndDeletedAtIsNull(normalizedCode)
                .orElseThrow(() -> new BusinessException("Mã giảm giá không tồn tại", HttpStatus.NOT_FOUND));

        long usedCount = orderRepository.countActiveVoucherUsage(voucher.getVoucherId(), INACTIVE_VOUCHER_ORDER_STATUSES);
        long customerUsedCount = orderRepository.countCustomerVoucherUsage(
                customer.getCustomerId(), voucher.getVoucherId(), INACTIVE_VOUCHER_ORDER_STATUSES);
        validateVoucherForOrder(voucher, request.orderSubtotal(), usedCount, customerUsedCount);

        BigDecimal discountAmount = calculateDiscount(voucher, request.orderSubtotal());
        BigDecimal finalAmount = request.orderSubtotal().subtract(discountAmount).max(BigDecimal.ZERO);

        return new ApplyVoucherResponse(
                voucher.getVoucherId(),
                voucher.getCode(),
                voucher.getName(),
                voucher.getDiscountType(),
                voucher.getDiscountValue(),
                request.orderSubtotal(),
                discountAmount,
                finalAmount,
                "Áp dụng mã " + voucher.getCode() + " thành công!");
    }

    public void validateVoucherForOrder(
            Voucher voucher,
            BigDecimal orderSubtotal,
            long usedCount,
            long customerUsedCount) {
        LocalDateTime now = LocalDateTime.now();
        if (voucher.getDeletedAt() != null || !STATUS_ACTIVE.equals(voucher.getStatus())) {
            throw new BusinessException("Mã giảm giá hiện đang tạm ngưng áp dụng", HttpStatus.BAD_REQUEST);
        }
        if (now.isBefore(voucher.getStartsAt())) {
            throw new BusinessException("Mã giảm giá chưa đến thời gian áp dụng", HttpStatus.BAD_REQUEST);
        }
        if (now.isAfter(voucher.getEndsAt())) {
            throw new BusinessException("Mã giảm giá đã hết hạn sử dụng", HttpStatus.BAD_REQUEST);
        }
        if (customerUsedCount >= voucher.getUsageLimitPerCustomer()) {
            throw new BusinessException(perCustomerLimitReachedMessage(voucher), HttpStatus.BAD_REQUEST);
        }
        if (voucher.getUsageLimit() != null && usedCount >= voucher.getUsageLimit()) {
            throw new BusinessException("Mã giảm giá đã hết lượt sử dụng", HttpStatus.BAD_REQUEST);
        }
        if (orderSubtotal == null || orderSubtotal.compareTo(BigDecimal.ZERO) <= 0) {
            throw new BusinessException("Vui lòng chọn ít nhất một sản phẩm để áp dụng mã giảm giá", HttpStatus.BAD_REQUEST);
        }
        if (orderSubtotal.compareTo(voucher.getMinOrderValue()) < 0) {
            throw new BusinessException(
                    "Đơn hàng cần tối thiểu " + formatVndPlain(voucher.getMinOrderValue()) + "₫ để dùng mã này",
                    HttpStatus.BAD_REQUEST);
        }
    }

    public BigDecimal calculateDiscount(Voucher voucher, BigDecimal orderSubtotal) {
        BigDecimal rawDiscount;
        if (TYPE_PERCENTAGE.equals(voucher.getDiscountType())) {
            rawDiscount = orderSubtotal
                    .multiply(voucher.getDiscountValue())
                    .divide(BigDecimal.valueOf(100), 2, RoundingMode.HALF_UP);
            if (voucher.getMaxDiscount() != null && rawDiscount.compareTo(voucher.getMaxDiscount()) > 0) {
                rawDiscount = voucher.getMaxDiscount();
            }
        } else {
            rawDiscount = voucher.getDiscountValue();
        }

        if (rawDiscount.compareTo(orderSubtotal) > 0) {
            return orderSubtotal.setScale(2, RoundingMode.HALF_UP);
        }
        return rawDiscount.max(BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP);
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
                .map(voucher -> toResponse(voucher, false, null, now, true, 0L))
                .toList();
    }

    // UC-29.2: View Voucher Details
    @Transactional(readOnly = true)
    public VoucherResponse getAdminVoucherDetail(Long voucherId) {
        Voucher voucher = voucherRepository.findByVoucherIdAndDeletedAtIsNull(voucherId)
                .orElseThrow(() -> new BusinessException("Không tìm thấy mã giảm giá", HttpStatus.NOT_FOUND));
        return toResponse(voucher, false, null, LocalDateTime.now(), true, 0L);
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

        int perCustomerLimit = request.usageLimitPerCustomer() != null ? request.usageLimitPerCustomer() : 1;
        if (perCustomerLimit > request.usageLimit()) {
            throw new BusinessException(
                    "Giới hạn lượt dùng mỗi khách không được vượt quá tổng giới hạn lượt dùng",
                    HttpStatus.BAD_REQUEST);
        }

        Voucher voucher = new Voucher();
        voucher.setCode(normalizedCode);
        voucher.setName(request.name().trim());
        voucher.setDiscountType(normalizedType);
        voucher.setDiscountValue(request.discountValue());
        voucher.setMinOrderValue(request.minOrderValue());
        voucher.setMaxDiscount(TYPE_PERCENTAGE.equals(normalizedType) ? request.maxDiscount() : null);
        voucher.setUsageLimit(request.usageLimit());
        voucher.setUsageLimitPerCustomer(perCustomerLimit);
        voucher.setStartsAt(request.startsAt());
        voucher.setEndsAt(request.endsAt());
        voucher.setStatus(normalizedStatus);
        voucher.setCreatedBy(creatorAdmin);

        Voucher saved = voucherRepository.save(voucher);
        return toResponse(saved, false, null, LocalDateTime.now(), true, 0L);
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
        return toResponse(saved, false, null, LocalDateTime.now(), true, 0L);
    }

    private Admin resolveCreatorAdmin(String actorEmail) {
        return adminRepository.findByEmailIgnoreCaseAndDeletedAtIsNull(actorEmail)
                .map(admin -> {
                    if (!STATUS_ACTIVE.equals(admin.getStatus())) {
                        throw new BusinessException("Tài khoản quản trị viên hiện không hoạt động", HttpStatus.FORBIDDEN);
                    }
                    return admin;
                })
                .orElseGet(() -> {
                    Staff staff = staffRepository.findByEmailIgnoreCaseAndDeletedAtIsNull(actorEmail)
                            .filter(s -> STATUS_ACTIVE.equals(s.getStatus()))
                            .orElseThrow(() -> new BusinessException(
                                    "Không tìm thấy tài khoản quản trị hoặc nhân viên hoạt động",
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

    private String formatVndPlain(BigDecimal value) {
        return String.format(Locale.US, "%,.0f", value).replace(',', '.');
    }

    private Map<Long, Long> loadCustomerUsageMap(Long customerId) {
        Map<Long, Long> map = new HashMap<>();
        for (Object[] row : orderRepository.countCustomerVoucherUsageGrouped(customerId, INACTIVE_VOUCHER_ORDER_STATUSES)) {
            if (row[0] != null && row[1] != null) {
                map.put(((Number) row[0]).longValue(), ((Number) row[1]).longValue());
            }
        }
        return map;
    }

    private String perCustomerLimitReachedMessage(Voucher voucher) {
        int limit = voucher.getUsageLimitPerCustomer();
        if (limit <= 1) {
            return "Bạn đã sử dụng mã giảm giá này rồi";
        }
        return "Bạn đã dùng hết " + limit + " lượt của mã giảm giá này";
    }

    private VoucherResponse toResponse(
            Voucher voucher,
            boolean saved,
            LocalDateTime savedAt,
            LocalDateTime now,
            boolean includeAdminMeta,
            long customerUsedCount) {
        int perCustomerLimit = voucher.getUsageLimitPerCustomer();
        int remainingUses = Math.max(0, perCustomerLimit - (int) Math.min(customerUsedCount, Integer.MAX_VALUE));
        boolean usedUp = remainingUses <= 0;
        return new VoucherResponse(
                voucher.getVoucherId(),
                voucher.getCode(),
                voucher.getName(),
                voucher.getDiscountType(),
                voucher.getDiscountValue(),
                voucher.getMinOrderValue(),
                voucher.getMaxDiscount(),
                voucher.getUsageLimit(),
                perCustomerLimit,
                voucher.getStartsAt(),
                voucher.getEndsAt(),
                voucher.getStatus(),
                includeAdminMeta && voucher.getCreatedBy() != null ? voucher.getCreatedBy().getAdminId() : null,
                includeAdminMeta && voucher.getCreatedBy() != null ? voucher.getCreatedBy().getEmail() : null,
                saved,
                savedAt,
                isVoucherCurrentlyUsable(voucher, now) && !usedUp,
                usedUp,
                customerUsedCount,
                remainingUses);
    }
}
