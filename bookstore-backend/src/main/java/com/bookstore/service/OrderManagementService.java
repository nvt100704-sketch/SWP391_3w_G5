package com.bookstore.service;
import com.bookstore.dto.request.OrderStatusRequest;
import com.bookstore.dto.response.OrderManagementResponse;
import com.bookstore.entity.OrderPayment;
import com.bookstore.entity.ShopOrder;
import com.bookstore.repository.OrderPaymentRepository;
import com.bookstore.repository.OrderRepository;

import com.bookstore.util.PublicRecordCode;

import com.bookstore.exception.BusinessException;
import com.bookstore.repository.AdminRepository;
import com.bookstore.entity.Staff;
import com.bookstore.repository.StaffRepository;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import jakarta.persistence.criteria.Predicate;
import java.util.ArrayList;
import java.util.Locale;
import java.util.List;
import java.time.Instant;
import com.bookstore.entity.ShopOrder.Status;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class OrderManagementService {
    private final OrderRepository orders;
    private final OrderService orderService;
    private final OrderPaymentRepository payments;
    private final StaffRepository staff;
    private final AdminRepository admins;

    public OrderManagementService(OrderRepository orders, OrderService orderService,
                                  StaffRepository staff, AdminRepository admins, OrderPaymentRepository payments) {
        this.orders = orders;
        this.orderService = orderService;
        this.staff = staff;
        this.admins = admins;
        this.payments = payments;
    }

    @Transactional(readOnly = true)
    public OrderManagementResponse.Page list(Authentication actor, int page, String keyword, String status) {
        requireReader(actor);
        var result = orders.findAll(search(keyword, status), PageRequest.of(Math.max(0, Math.min(page, 100_000)), 10,
                Sort.by(Sort.Direction.DESC, "createdAt", "id")));
        return new OrderManagementResponse.Page(result.map(this::row).getContent(),
                result.getNumber(), result.getTotalPages(), result.getTotalElements());
    }

    private Specification<ShopOrder> search(String keyword, String status) {
        String term = keyword == null ? "" : keyword.strip();
        if (term.length() > 150) throw new BusinessException("Từ khóa tối đa 150 ký tự.");
        ShopOrder.Status filter = parseStatus(status);
        // Escape LIKE wildcards so user input is treated literally.
        String pattern = "%" + term.toLowerCase(Locale.ROOT)
                .replace("!", "!!").replace("%", "!%").replace("_", "!_") + "%";
        boolean publicCode = PublicRecordCode.isPublicCode(term);
        Long orderId = publicCode ? PublicRecordCode.orderId(term) : PublicRecordCode.legacyId(term);
        return (root, query, cb) -> {
            var predicates = new ArrayList<Predicate>();
            // The two gateway-only states share the five visible order-status filters.
            if (filter == Status.PENDING_CONFIRMATION) predicates.add(root.get("status").in(Status.PENDING_CONFIRMATION, Status.PENDING_PAYMENT));
            else if (filter == Status.CANCELED) predicates.add(root.get("status").in(Status.CANCELED, Status.PAYMENT_EXPIRED));
            else if (filter != null) predicates.add(cb.equal(root.get("status"), filter));
            if (publicCode) {
                predicates.add(orderId == null ? cb.disjunction() : cb.equal(root.get("id"), orderId));
            } else if (!term.isEmpty()) {
                var matches = new ArrayList<Predicate>();
                matches.add(cb.like(cb.lower(root.get("recipientName")), pattern, '!'));
                matches.add(cb.like(cb.lower(root.get("recipientPhone")), pattern, '!'));
                matches.add(cb.like(cb.lower(root.get("customer").get("fullName")), pattern, '!'));
                if (orderId != null) matches.add(cb.equal(root.get("id"), orderId));
                predicates.add(cb.or(matches.toArray(Predicate[]::new)));
            }
            return cb.and(predicates.toArray(Predicate[]::new));
        };
    }

    private ShopOrder.Status parseStatus(String status) {
        if (status == null || status.isBlank()) return null;
        try {
            return ShopOrder.Status.valueOf(status);
        } catch (IllegalArgumentException ex) {
            throw new BusinessException("Trạng thái đơn hàng không hợp lệ.");
        }
    }

    @Transactional(readOnly = true)
    public OrderManagementResponse.Detail detail(Authentication actor, Long id) {
        requireReader(actor);
        return toDetail(orders.findById(id).orElseThrow(this::notFound), true);
    }

    @Transactional
    public OrderManagementResponse.Detail update(Authentication actor, Long id, OrderStatusRequest request) {
        requireReader(actor);
        Staff handler = hasRole(actor, "STAFF") ? requireStaff(actor) : null;
        Status expected = parseStatus(request.expectedStatus());
        Status target = parseStatus(request.status());
        ShopOrder order = orders.findForUpdate(id).orElseThrow(this::notFound);
        if (expected == null || order.status != expected) {
            throw conflict("Đơn hàng đã thay đổi. Vui lòng tải lại chi tiết.");
        }

        OrderPayment payment = payments.findFirstByOrderIdOrderByIdDesc(id).orElse(null);
        if (target == null || !allowedStatuses(order, payment).contains(target)) {
            throw conflict("Không thể chuyển trạng thái đơn hàng. Vui lòng tải lại và kiểm tra thanh toán.");
        }

        Instant now = Instant.now();
        switch (target) {
            case CONFIRMED -> {
                order.status = Status.CONFIRMED;
                order.confirmedAt = now;
            }
            case CANCELED -> {
                String reason = request.cancelReason();
                if (reason == null || reason.isBlank() || reason.length() > 500) {
                    throw new BusinessException("Vui lòng nhập lý do hủy (tối đa 500 ký tự).");
                }
                order.cancelReason = reason.strip();
                orderService.completeCancellation(order); // releases reserved inventory
                payment.status = OrderPayment.Status.FAILED;
            }
            case SHIPPING -> orderService.markShipped(order); // consumes reserved + on-hand once
            case DELIVERED -> {
                // Direct CONFIRMED -> DELIVERED must export reserved stock exactly once.
                // The existing order lock and markShipped overload keep this atomic.
                if (order.status == Status.CONFIRMED) orderService.markShipped(order);
                order.status = Status.DELIVERED;
                order.deliveredAt = now;
                if (order.paymentMethod == ShopOrder.Method.COD && payment.status == OrderPayment.Status.PENDING) {
                    payment.status = OrderPayment.Status.PAID;
                    payment.paidAt = now;
                    payment.confirmedBy = handler;
                }
            }
            default -> throw conflict("Trạng thái không được phép cập nhật thủ công.");
        }
        // staff_id references Staff, not Admin. Admin must never overwrite it with an Admin ID.
        if (handler != null) order.staff = handler;
        else org.slf4j.LoggerFactory.getLogger(OrderManagementService.class).info(
                "Order {} status changed by ADMIN {}: {} -> {}", id, actor.getName(), expected, target);
        return toDetail(order, true);
    }

    // VNPay confirmation/expiry belong to the existing gateway; no manual payment or refund.
    // Admin/Staff can cancel unpaid COD orders only while awaiting confirmation.
    private List<Status> allowedStatuses(ShopOrder order, OrderPayment payment) {
        if (payment == null || payment.method != order.paymentMethod) return List.of();
        boolean cod = order.paymentMethod == ShopOrder.Method.COD;
        boolean unpaidCod = cod && payment.status == OrderPayment.Status.PENDING;
        boolean paid = payment.status == OrderPayment.Status.PAID;
        return switch (order.status) {
            case PENDING_CONFIRMATION -> unpaidCod ? List.of(Status.CONFIRMED, Status.CANCELED) : List.of();
            case CONFIRMED -> unpaidCod || paid ? List.of(Status.SHIPPING, Status.DELIVERED) : List.of();
            case SHIPPING -> unpaidCod || paid ? List.of(Status.DELIVERED) : List.of();
            default -> List.of();
        };
    }

    private BusinessException conflict(String message) {
        return new BusinessException(message, HttpStatus.CONFLICT);
    }

    private OrderManagementResponse.Detail toDetail(ShopOrder order, boolean canManage) {
        List<Status> next = canManage ? allowedStatuses(order,
                payments.findFirstByOrderIdOrderByIdDesc(order.id).orElse(null)) : List.of();
        return new OrderManagementResponse.Detail(orderService.toDetail(order), order.customer.getCustomerId(),
                order.customer.getFullName(), order.customer.getEmail(), order.staff == null ? null : order.staff.getStaffId(),
                order.staff == null ? null : order.staff.getEmail(), order.voucherDiscount, order.placedAt, next);
    }

    private BusinessException notFound() {
        return new BusinessException("Không tìm thấy đơn hàng.", HttpStatus.NOT_FOUND);
    }

    private OrderManagementResponse.Row row(ShopOrder order) {
        return new OrderManagementResponse.Row(orderService.summary(order), order.customer.getCustomerId(),
                order.customer.getFullName(), order.recipientName, order.recipientPhone,
                allowedStatuses(order, payments.findFirstByOrderIdOrderByIdDesc(order.id).orElse(null)));
    }

    private void requireReader(Authentication actor) {
        if (hasRole(actor, "STAFF")) {
            requireStaff(actor);
        } else if (hasRole(actor, "ADMIN")) {
            admins.findByEmailIgnoreCaseAndDeletedAtIsNull(actor.getName())
                    .filter(a -> "ACTIVE".equals(a.getStatus())).orElseThrow(this::forbidden);
        } else {
            throw forbidden();
        }
    }

    private Staff requireStaff(Authentication actor) {
        if (!hasRole(actor, "STAFF")) throw forbidden();
        return staff.findByEmailIgnoreCaseAndDeletedAtIsNull(actor.getName())
                .filter(s -> "ACTIVE".equals(s.getStatus())).orElseThrow(this::forbidden);
    }

    private boolean hasRole(Authentication actor, String role) {
        return actor != null && actor.isAuthenticated() && actor.getAuthorities().stream()
                .anyMatch(a -> a.getAuthority().equals("ROLE_" + role));
    }

    private BusinessException forbidden() {
        return new BusinessException("Bạn không có quyền quản lý đơn hàng.", HttpStatus.FORBIDDEN);
    }
}
