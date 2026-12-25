package com.bookstore.service;

import com.bookstore.dto.request.ApplyVoucherRequest;
import com.bookstore.dto.request.CreateVoucherRequest;
import com.bookstore.dto.request.UpdateVoucherRequest;
import com.bookstore.dto.request.UpdateVoucherStatusRequest;
import com.bookstore.dto.response.ApplyVoucherResponse;
import com.bookstore.dto.response.VoucherResponse;
import com.bookstore.entity.Admin;
import com.bookstore.entity.Customer;
import com.bookstore.entity.SavedVoucher;
import com.bookstore.entity.SavedVoucherId;
import com.bookstore.entity.ShopOrder;
import com.bookstore.entity.Staff;
import com.bookstore.entity.Voucher;
import com.bookstore.exception.BusinessException;
import com.bookstore.mapper.VoucherMapper;
import com.bookstore.repository.AdminRepository;
import com.bookstore.repository.CustomerRepository;
import com.bookstore.repository.OrderRepository;
import com.bookstore.repository.SavedVoucherRepository;
import com.bookstore.repository.StaffRepository;
import com.bookstore.repository.VoucherRepository;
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
import java.util.Optional;
import java.util.Set;

@Service
public class VoucherService {

    private static final String TYPE_PERCENTAGE = "PERCENTAGE";
    private static final String TYPE_FIXED_AMOUNT = "FIXED_AMOUNT";
    private static final String STATUS_ACTIVE = "ACTIVE";
    private static final String STATUS_INACTIVE = "INACTIVE";

    // BR-16: Đơn bị hủy hoặc hết hạn thanh toán VNPay không tính vào lượt dùng (tự động hoàn mã)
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
            OrderRepository orderRepository
    ) {
        this.voucherRepository = voucherRepository;
        this.savedVoucherRepository = savedVoucherRepository;
        this.customerRepository = customerRepository;
        this.adminRepository = adminRepository;
        this.staffRepository = staffRepository;
        this.orderRepository = orderRepository;
    }

    // ==================== CUSTOMER (UC-15, UC-16, UC-17, UC-18) ====================

    // UC-15: Xem danh sách voucher đang khả dụng (lọc thêm theo orderAmount nếu có)
    @Transactional(readOnly = true)
    public List<VoucherResponse> getAvailableVouchers(BigDecimal orderAmount, String customerEmail) {
        if (orderAmount != null && orderAmount.compareTo(BigDecimal.ZERO) < 0) {
            throw new BusinessException("Giá trị đơn hàng không hợp lệ", HttpStatus.BAD_REQUEST);
        }

        LocalDateTime now = LocalDateTime.now();

        // Nếu khách đang đăng nhập, nạp thêm danh sách mã đã lưu & số lần khách đã dùng từng mã
        Set<Long> savedIds = Collections.emptySet();
        Map<Long, Long> customerUsageMap = Collections.emptyMap();
        Customer customer = findCustomerIfPresent(customerEmail);
        if (customer != null) {
            savedIds = new HashSet<>(savedVoucherRepository.findSavedVoucherIdsByCustomerId(customer.getCustomerId()));
            customerUsageMap = loadCustomerUsageMap(customer.getCustomerId());
        }

        Set<Long> finalSavedIds = savedIds;
        Map<Long, Long> finalUsageMap = customerUsageMap;

        return voucherRepository.findAvailableVouchers(now)
                .stream()
                .filter(voucher -> orderAmount == null || voucher.getMinOrderValue().compareTo(orderAmount) <= 0)
                .map(voucher -> VoucherMapper.toResponse(
                        voucher,
                        finalSavedIds.contains(voucher.getVoucherId()),
                        null,
                        isVoucherActiveAt(voucher, now),
                        false,
                        finalUsageMap.getOrDefault(voucher.getVoucherId(), 0L)
                ))
                .toList();
    }

    // UC-16: Lưu mã giảm giá vào ví (BR-17, BR-26: lưu không tính là đã sử dụng)
    @Transactional
    public VoucherResponse saveVoucher(String customerEmail, Long voucherId) {
        Customer customer = getActiveCustomer(customerEmail);
        Voucher voucher = findVoucherOrThrow(voucherId, "Mã giảm giá không tồn tại");
        LocalDateTime now = LocalDateTime.now();

        if (!isVoucherActiveAt(voucher, now)) {
            throw new BusinessException("Mã giảm giá đã hết hạn hoặc không còn khả dụng", HttpStatus.BAD_REQUEST);
        }

        long customerUsedCount = orderRepository.countCustomerVoucherUsage(
                customer.getCustomerId(), voucherId, INACTIVE_VOUCHER_ORDER_STATUSES
        );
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

        return VoucherMapper.toResponse(voucher, true, now, true, false, customerUsedCount);
    }

    // UC-17: Xem danh sách voucher đã lưu trong ví
    @Transactional(readOnly = true)
    public List<VoucherResponse> getSavedVouchers(String customerEmail) {
        Customer customer = getActiveCustomer(customerEmail);
        LocalDateTime now = LocalDateTime.now();
        Map<Long, Long> customerUsageMap = loadCustomerUsageMap(customer.getCustomerId());

        return savedVoucherRepository.findSavedVouchersWithDetails(customer.getCustomerId())
                .stream()
                .map(saved -> {
                    Voucher voucher = saved.getVoucher();
                    long usedCount = customerUsageMap.getOrDefault(voucher.getVoucherId(), 0L);
                    return VoucherMapper.toResponse(
                            voucher,
                            true,
                            saved.getSavedAt(),
                            isVoucherActiveAt(voucher, now),
                            false,
                            usedCount
                    );
                })
                .toList();
    }

    // UC-18: Áp dụng mã giảm giá (bước xem trước — OrderService.place sẽ kiểm tra & tính lại khi đặt thật)
    @Transactional(readOnly = true)
    public ApplyVoucherResponse applyVoucher(String customerEmail, ApplyVoucherRequest request) {
        Customer customer = getActiveCustomer(customerEmail);
        String normalizedCode = request.code().trim().toUpperCase(Locale.ROOT);

        Voucher voucher = voucherRepository.findByCodeIgnoreCaseAndDeletedAtIsNull(normalizedCode)
                .orElseThrow(() -> new BusinessException("Mã giảm giá không tồn tại", HttpStatus.NOT_FOUND));

        long usedCount = orderRepository.countActiveVoucherUsage(
                voucher.getVoucherId(), INACTIVE_VOUCHER_ORDER_STATUSES
        );
        long customerUsedCount = orderRepository.countCustomerVoucherUsage(
                customer.getCustomerId(), voucher.getVoucherId(), INACTIVE_VOUCHER_ORDER_STATUSES
        );

        validateVoucherForOrder(voucher, request.orderSubtotal(), usedCount, customerUsedCount);

        BigDecimal discountAmount = calculateDiscount(voucher, request.orderSubtotal());
        return VoucherMapper.toApplyResponse(voucher, request.orderSubtotal(), discountAmount);
    }

    // Kiểm tra đầy đủ điều kiện BR-17 & BR-18 (dùng chung cho cả Preview và OrderService.place)
    public void validateVoucherForOrder(
            Voucher voucher,
            BigDecimal orderSubtotal,
            long usedCount,
            long customerUsedCount
    ) {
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
                    HttpStatus.BAD_REQUEST
            );
        }
    }

    // Tính số tiền giảm giá theo BR-19 (dùng BigDecimal để chính xác tiền tệ, dùng chung với OrderService)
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

        // Tiền giảm không bao giờ vượt quá tiền hàng và không nhỏ hơn 0
        if (rawDiscount.compareTo(orderSubtotal) > 0) {
            return orderSubtotal.setScale(2, RoundingMode.HALF_UP);
        }
        return rawDiscount.max(BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP);
    }

    // ==================== ADMIN / STAFF (UC-28) ====================

    // UC-28.1: Xem và lọc danh sách mã giảm giá
    @Transactional(readOnly = true)
    public List<VoucherResponse> getAdminVouchers(String status, String keyword) {
        String normalizedStatus = parseOptionalStatusFilter(status);
        String trimmedKeyword = normalizeBlankToNull(keyword);
        String lowerKeyword = trimmedKeyword != null ? trimmedKeyword.toLowerCase(Locale.ROOT) : null;
        LocalDateTime now = LocalDateTime.now();

        return voucherRepository.findByDeletedAtIsNullOrderByVoucherIdDesc()
                .stream()
                .filter(voucher -> matchesAdminFilter(voucher, normalizedStatus, lowerKeyword))
                .map(voucher -> VoucherMapper.toResponse(
                        voucher,
                        false,
                        null,
                        isVoucherActiveAt(voucher, now),
                        true,
                        0L
                ))
                .toList();
    }

    // UC-28.2: Xem chi tiết mã giảm giá
    @Transactional(readOnly = true)
    public VoucherResponse getAdminVoucherDetail(Long voucherId) {
        Voucher voucher = findVoucherOrThrow(voucherId, "Không tìm thấy mã giảm giá");
        LocalDateTime now = LocalDateTime.now();
        return VoucherMapper.toResponse(voucher, false, null, isVoucherActiveAt(voucher, now), true, 0L);
    }

    // UC-28.3: Tạo mã giảm giá mới (BR-51 & BR-52)
    @Transactional
    public VoucherResponse createVoucher(String actorEmail, CreateVoucherRequest request) {
        Admin creatorAdmin = resolveCreatorAdmin(actorEmail);
        String normalizedCode = request.code().trim().toUpperCase(Locale.ROOT);

        if (voucherRepository.existsByCodeIgnoreCase(normalizedCode)) {
            throw new BusinessException("Mã voucher '" + normalizedCode + "' đã tồn tại", HttpStatus.CONFLICT);
        }

        Voucher voucher = new Voucher();
        applyValidatedVoucherFields(
                voucher,
                normalizedCode,
                request.name(),
                request.discountType(),
                request.discountValue(),
                request.minOrderValue(),
                request.maxDiscount(),
                request.usageLimit(),
                request.usageLimitPerCustomer(),
                request.startsAt(),
                request.endsAt(),
                request.status()
        );
        voucher.setCreatedBy(creatorAdmin);

        Voucher saved = voucherRepository.save(voucher);
        LocalDateTime now = LocalDateTime.now();
        return VoucherMapper.toResponse(saved, false, null, isVoucherActiveAt(saved, now), true, 0L);
    }

    // Chỉnh sửa thông tin mã giảm giá (BR-51 & BR-52 + không giảm tổng lượt thấp hơn số lượt đã dùng)
    @Transactional
    public VoucherResponse updateVoucher(Long voucherId, UpdateVoucherRequest request) {
        Voucher voucher = findVoucherOrThrow(voucherId, "Không tìm thấy mã giảm giá để chỉnh sửa");
        String normalizedCode = request.code().trim().toUpperCase(Locale.ROOT);

        if (voucherRepository.existsByCodeIgnoreCaseAndVoucherIdNot(normalizedCode, voucherId)) {
            throw new BusinessException("Mã voucher '" + normalizedCode + "' đã tồn tại", HttpStatus.CONFLICT);
        }

        long usedCount = orderRepository.countActiveVoucherUsage(voucherId, INACTIVE_VOUCHER_ORDER_STATUSES);
        if (request.usageLimit() < usedCount) {
            throw new BusinessException(
                    "Tổng lượt dùng không được nhỏ hơn số lượt đã sử dụng (" + usedCount + ")",
                    HttpStatus.BAD_REQUEST
            );
        }

        applyValidatedVoucherFields(
                voucher,
                normalizedCode,
                request.name(),
                request.discountType(),
                request.discountValue(),
                request.minOrderValue(),
                request.maxDiscount(),
                request.usageLimit(),
                request.usageLimitPerCustomer(),
                request.startsAt(),
                request.endsAt(),
                request.status()
        );

        Voucher saved = voucherRepository.save(voucher);
        LocalDateTime now = LocalDateTime.now();
        return VoucherMapper.toResponse(saved, false, null, isVoucherActiveAt(saved, now), true, 0L);
    }

    // UC-28.4: Xóa mềm mã giảm giá (giữ nguyên khóa ngoại cho các đơn hàng lịch sử)
    @Transactional
    public void deleteVoucher(Long voucherId) {
        Voucher voucher = findVoucherOrThrow(voucherId, "Không tìm thấy mã giảm giá để xóa");
        voucher.setDeletedAt(LocalDateTime.now());
        voucher.setStatus(STATUS_INACTIVE);
        voucherRepository.save(voucher);
    }

    // Chuyển nhanh trạng thái ACTIVE <-> INACTIVE
    @Transactional
    public VoucherResponse updateVoucherStatus(Long voucherId, UpdateVoucherStatusRequest request) {
        Voucher voucher = findVoucherOrThrow(voucherId, "Không tìm thấy mã giảm giá");
        String normalizedStatus = parseRequiredStatus(request.status());

        voucher.setStatus(normalizedStatus);
        Voucher saved = voucherRepository.save(voucher);
        LocalDateTime now = LocalDateTime.now();
        return VoucherMapper.toResponse(saved, false, null, isVoucherActiveAt(saved, now), true, 0L);
    }

    // ==================== PRIVATE HELPERS ====================

    private void applyValidatedVoucherFields(
            Voucher voucher,
            String normalizedCode,
            String name,
            String discountType,
            BigDecimal discountValue,
            BigDecimal minOrderValue,
            BigDecimal maxDiscount,
            Integer usageLimit,
            Integer usageLimitPerCustomer,
            LocalDateTime startsAt,
            LocalDateTime endsAt,
            String rawStatus
    ) {
        String normalizedType = parseDiscountType(discountType);
        if (TYPE_PERCENTAGE.equals(normalizedType)
                && discountValue.compareTo(BigDecimal.valueOf(100)) > 0) {
            throw new BusinessException("Phần trăm giảm giá không được vượt quá 100%", HttpStatus.BAD_REQUEST);
        }

        if (!endsAt.isAfter(startsAt)) {
            throw new BusinessException("Thời gian kết thúc phải sau thời gian bắt đầu", HttpStatus.BAD_REQUEST);
        }

        String normalizedStatus = rawStatus != null && !rawStatus.isBlank()
                ? parseRequiredStatus(rawStatus)
                : STATUS_ACTIVE;

        int perCustomerLimit = usageLimitPerCustomer != null ? usageLimitPerCustomer : 1;
        if (perCustomerLimit > usageLimit) {
            throw new BusinessException(
                    "Giới hạn lượt dùng mỗi khách không được vượt quá tổng giới hạn lượt dùng",
                    HttpStatus.BAD_REQUEST
            );
        }

        voucher.setCode(normalizedCode);
        voucher.setName(name.trim());
        voucher.setDiscountType(normalizedType);
        voucher.setDiscountValue(discountValue);
        voucher.setMinOrderValue(minOrderValue);
        voucher.setMaxDiscount(TYPE_PERCENTAGE.equals(normalizedType) ? maxDiscount : null);
        voucher.setUsageLimit(usageLimit);
        voucher.setUsageLimitPerCustomer(perCustomerLimit);
        voucher.setStartsAt(startsAt);
        voucher.setEndsAt(endsAt);
        voucher.setStatus(normalizedStatus);
    }

    private Voucher findVoucherOrThrow(Long voucherId, String notFoundMessage) {
        return voucherRepository.findByVoucherIdAndDeletedAtIsNull(voucherId)
                .orElseThrow(() -> new BusinessException(notFoundMessage, HttpStatus.NOT_FOUND));
    }

    private Customer getActiveCustomer(String email) {
        Customer customer = customerRepository.findByEmailIgnoreCaseAndDeletedAtIsNull(email)
                .orElseThrow(() -> new BusinessException("Không tìm thấy tài khoản khách hàng", HttpStatus.NOT_FOUND));
        if (!STATUS_ACTIVE.equals(customer.getStatus())) {
            throw new BusinessException("Tài khoản hiện đang bị khóa hoặc ngừng hoạt động", HttpStatus.FORBIDDEN);
        }
        return customer;
    }

    private Customer findCustomerIfPresent(String customerEmail) {
        if (customerEmail == null || customerEmail.isBlank()) {
            return null;
        }
        return customerRepository.findByEmailIgnoreCaseAndDeletedAtIsNull(customerEmail).orElse(null);
    }

    // Xác định Admin tạo mã (nếu Staff tạo thì gắn Admin quản lý của Staff đó)
    private Admin resolveCreatorAdmin(String actorEmail) {
        Optional<Admin> adminOpt = adminRepository.findByEmailIgnoreCaseAndDeletedAtIsNull(actorEmail);
        if (adminOpt.isPresent()) {
            Admin admin = adminOpt.get();
            if (!STATUS_ACTIVE.equals(admin.getStatus())) {
                throw new BusinessException("Tài khoản quản trị viên hiện không hoạt động", HttpStatus.FORBIDDEN);
            }
            return admin;
        }

        Optional<Staff> staffOpt = staffRepository.findByEmailIgnoreCaseAndDeletedAtIsNull(actorEmail);
        if (staffOpt.isPresent()) {
            Staff staff = staffOpt.get();
            if (!STATUS_ACTIVE.equals(staff.getStatus())) {
                throw new BusinessException("Tài khoản nhân viên hiện không hoạt động", HttpStatus.FORBIDDEN);
            }
            return staff.getManagedByAdmin();
        }

        throw new BusinessException("Không tìm thấy tài khoản quản trị hoặc nhân viên hoạt động", HttpStatus.FORBIDDEN);
    }

    private boolean isVoucherActiveAt(Voucher voucher, LocalDateTime now) {
        return voucher.getDeletedAt() == null
                && STATUS_ACTIVE.equals(voucher.getStatus())
                && !now.isBefore(voucher.getStartsAt())
                && !now.isAfter(voucher.getEndsAt());
    }

    private String parseDiscountType(String rawType) {
        String upper = rawType.trim().toUpperCase(Locale.ROOT);
        if (!TYPE_PERCENTAGE.equals(upper) && !TYPE_FIXED_AMOUNT.equals(upper)) {
            throw new BusinessException("Loại giảm giá phải là PERCENTAGE hoặc FIXED_AMOUNT", HttpStatus.BAD_REQUEST);
        }
        return upper;
    }

    private String parseRequiredStatus(String rawStatus) {
        String upper = rawStatus.trim().toUpperCase(Locale.ROOT);
        if (!STATUS_ACTIVE.equals(upper) && !STATUS_INACTIVE.equals(upper)) {
            throw new BusinessException("Trạng thái voucher phải là ACTIVE hoặc INACTIVE", HttpStatus.BAD_REQUEST);
        }
        return upper;
    }

    private String parseOptionalStatusFilter(String rawStatus) {
        String trimmed = normalizeBlankToNull(rawStatus);
        if (trimmed == null) {
            return null;
        }
        String upper = trimmed.toUpperCase(Locale.ROOT);
        if (!STATUS_ACTIVE.equals(upper) && !STATUS_INACTIVE.equals(upper)) {
            throw new BusinessException(
                    "Trạng thái lọc không hợp lệ (chỉ nhận ACTIVE hoặc INACTIVE)",
                    HttpStatus.BAD_REQUEST
            );
        }
        return upper;
    }

    private boolean matchesAdminFilter(Voucher voucher, String status, String lowerKeyword) {
        if (status != null && !status.equalsIgnoreCase(voucher.getStatus())) {
            return false;
        }
        if (lowerKeyword == null) {
            return true;
        }
        boolean matchCode = voucher.getCode() != null
                && voucher.getCode().toLowerCase(Locale.ROOT).contains(lowerKeyword);
        boolean matchName = voucher.getName() != null
                && voucher.getName().toLowerCase(Locale.ROOT).contains(lowerKeyword);
        return matchCode || matchName;
    }

    // Gom nhóm số lượt khách đã dùng theo từng voucher_id trong 1 câu GROUP BY (tránh N+1 query)
    private Map<Long, Long> loadCustomerUsageMap(Long customerId) {
        Map<Long, Long> usageMap = new HashMap<>();
        List<Object[]> rows = orderRepository.countCustomerVoucherUsageGrouped(
                customerId, INACTIVE_VOUCHER_ORDER_STATUSES
        );
        for (Object[] row : rows) {
            if (row[0] != null && row[1] != null) {
                Long voucherId = ((Number) row[0]).longValue();
                Long count = ((Number) row[1]).longValue();
                usageMap.put(voucherId, count);
            }
        }
        return usageMap;
    }

    private String perCustomerLimitReachedMessage(Voucher voucher) {
        int limit = voucher.getUsageLimitPerCustomer();
        if (limit <= 1) {
            return "Bạn đã sử dụng mã giảm giá này rồi";
        }
        return "Bạn đã dùng hết " + limit + " lượt của mã giảm giá này";
    }

    private String normalizeBlankToNull(String value) {
        if (value == null || value.isBlank()) {
            return null;
        }
        return value.trim();
    }

    private String formatVndPlain(BigDecimal value) {
        return String.format(Locale.US, "%,.0f", value).replace(',', '.');
    }
}
