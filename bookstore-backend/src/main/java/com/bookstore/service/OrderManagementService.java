package com.bookstore.service;

import com.bookstore.dto.request.OrderStatusRequest;
import com.bookstore.dto.response.OrderManagementResponse;
import com.bookstore.entity.OrderPayment;
import com.bookstore.entity.ShopOrder.Status;
import com.bookstore.entity.ShopOrder;
import com.bookstore.entity.Staff;
import com.bookstore.exception.BusinessException;
import com.bookstore.repository.AdminRepository;
import com.bookstore.repository.OrderPaymentRepository;
import com.bookstore.repository.OrderRepository;
import com.bookstore.repository.StaffRepository;
import com.bookstore.util.PublicRecordCode;

import jakarta.persistence.criteria.Predicate;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

@Service
public class OrderManagementService {
    private static final Logger log = LoggerFactory.getLogger(OrderManagementService.class);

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
        return toDetail(orders.findById(id).orElseThrow(this::notFound));
    }

    @Transactional
    public OrderManagementResponse.Detail update(Authentication actor, Long id, OrderStatusRequest request) {
        requireReader(actor);
        Staff handler = hasRole(actor, "STAFF") ? requireStaff(actor) : null;
        Status expected = parseStatus(request.expectedStatus());
        Status target = parseStatus(request.status());
        ShopOrder order = orders.findForUpdate(id).orElseThrow(this::notFound);
        if (expected == null || order.getStatus() != expected) {
            throw conflict("Đơn hàng đã thay đổi. Vui lòng tải lại chi tiết.");
        }

        OrderPayment payment = payments.findFirstByOrderIdOrderByIdDesc(id).orElse(null);
        if (target == null || !allowedStatuses(order, payment).contains(target)) {
            throw conflict("Không thể chuyển trạng thái đơn hàng. Vui lòng tải lại và kiểm tra thanh toán.");
        }

        Instant now = Instant.now();
        switch (target) {
            case CONFIRMED -> order.confirm(now);
            case CANCELED -> {
                String reason = request.cancelReason();
                if (reason == null || reason.isBlank() || reason.length() > 500) {
                    throw new BusinessException("Vui lòng nhập lý do hủy (tối đa 500 ký tự).");
                }
                order.setCancelReason(reason.strip());
                orderService.completeCancellation(order); // releases reserved inventory
                payment.markFailed();
            }
            case SHIPPING -> orderService.markShipped(order); // consumes reserved + on-hand once
            case DELIVERED -> {
                if (order.getStatus() == Status.CONFIRMED) {
                    orderService.markShipped(order);
                }
                order.markDelivered(now);
                if (order.getPaymentMethod() == ShopOrder.Method.COD && payment.getStatus() == OrderPayment.Status.PENDING) {
                    payment.confirmCod(handler, now);
                }
            }
            default -> throw conflict("Trạng thái không được phép cập nhật thủ công.");
        }
        // staff_id references Staff, not Admin. Admin must never overwrite it with an Admin ID.
        if (handler != null) {
            order.setStaff(handler);
        } else {
            log.info("Order {} status changed by ADMIN {}: {} -> {}", id, actor.getName(), expected, target);
        }
        return toDetail(order);
    }

    // VNPay confirmation/expiry belong to the existing gateway; no manual payment or refund.
    // Admin/Staff can cancel unpaid COD orders only while awaiting confirmation.
    private List<Status> allowedStatuses(ShopOrder order, OrderPayment payment) {
        if (payment == null || payment.getMethod() != order.getPaymentMethod()) return List.of();
        boolean cod = order.getPaymentMethod() == ShopOrder.Method.COD;
        boolean unpaidCod = cod && payment.getStatus() == OrderPayment.Status.PENDING;
        boolean paid = payment.getStatus() == OrderPayment.Status.PAID;
        return switch (order.getStatus()) {
            case PENDING_CONFIRMATION -> unpaidCod ? List.of(Status.CONFIRMED, Status.CANCELED) : List.of();
            case CONFIRMED -> unpaidCod || paid ? List.of(Status.SHIPPING, Status.DELIVERED) : List.of();
            case SHIPPING -> unpaidCod || paid ? List.of(Status.DELIVERED) : List.of();
            default -> List.of();
        };
    }

    private BusinessException conflict(String message) {
        return new BusinessException(message, HttpStatus.CONFLICT);
    }

    private OrderManagementResponse.Detail toDetail(ShopOrder order) {
        OrderPayment payment = payments.findFirstByOrderIdOrderByIdDesc(order.getId()).orElse(null);
        List<Status> next = allowedStatuses(order, payment);
        Staff handler = order.getStaff();
        return new OrderManagementResponse.Detail(
                orderService.toDetail(order),
                order.getCustomer().getCustomerId(),
                order.getCustomer().getFullName(),
                order.getCustomer().getEmail(),
                handler == null ? null : handler.getStaffId(),
                handler == null ? null : handler.getEmail(),
                order.getVoucherDiscount(),
                order.getPlacedAt(),
                next
        );
    }

    private BusinessException notFound() {
        return new BusinessException("Không tìm thấy đơn hàng.", HttpStatus.NOT_FOUND);
    }

    private OrderManagementResponse.Row row(ShopOrder order) {
        OrderPayment payment = payments.findFirstByOrderIdOrderByIdDesc(order.getId()).orElse(null);
        return new OrderManagementResponse.Row(
                orderService.summary(order),
                order.getCustomer().getCustomerId(),
                order.getCustomer().getFullName(),
                order.getRecipientName(),
                order.getRecipientPhone(),
                allowedStatuses(order, payment)
        );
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
