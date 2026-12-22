package com.bookstore.service;
import com.bookstore.dto.response.CustomerDTO;
import com.bookstore.entity.Customer;
import com.bookstore.entity.CustomerStatusHistory;
import com.bookstore.mapper.CustomerMapper;
import com.bookstore.repository.CustomerRepository;
import com.bookstore.repository.CustomerStatusHistoryRepository;

import com.bookstore.util.PublicRecordCode;

import com.bookstore.exception.BusinessException;
import com.bookstore.entity.Admin;
import com.bookstore.repository.AdminRepository;
import com.bookstore.repository.StaffRepository;
import jakarta.persistence.criteria.Predicate;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.util.ArrayList;
import java.util.Locale;
import java.util.List;
import java.util.Set;

@Service
public class CustomerManagementService {
    private static final int SIZE = 10;
    private static final Set<String> FILTER_STATUSES = Set.of("ACTIVE", "LOCKED");
    private static final Set<String> EDIT_STATUSES = FILTER_STATUSES;

    private final CustomerRepository customers;
    private final AdminRepository admins;
    private final StaffRepository staff;
    private final CustomerStatusHistoryRepository history;

    public CustomerManagementService(CustomerRepository customers, AdminRepository admins, StaffRepository staff, CustomerStatusHistoryRepository history) {
        this.customers = customers; this.admins = admins; this.staff = staff; this.history = history;
    }

    @Transactional(readOnly = true)
    public CustomerDTO.PageResponse<CustomerDTO.Summary> list(Authentication actor, int page, String keyword, String status) {
        requireReader(actor);
        validatePage(page);
        String query = keyword == null ? "" : keyword.strip();
        if (query.length() > 150) throw bad("Từ khóa tối đa 150 ký tự.");
        String filter = status == null ? "" : status.strip();
        if (!filter.isEmpty() && !FILTER_STATUSES.contains(filter)) throw bad("Trạng thái lọc không hợp lệ.");
        boolean publicCode = PublicRecordCode.isPublicCode(query);
        Long exactId = publicCode ? PublicRecordCode.customerId(query) : PublicRecordCode.legacyId(query);
        Specification<Customer> spec = (root, criteria, cb) -> {
            var all = new ArrayList<Predicate>();
            all.add(cb.isNull(root.get("deletedAt")));
            all.add(root.get("status").in(FILTER_STATUSES));
            if (!filter.isEmpty()) all.add(cb.equal(root.get("status"), filter));
            if (publicCode) {
                all.add(exactId == null ? cb.disjunction() : cb.equal(root.get("customerId"), exactId));
            } else if (!query.isEmpty()) {
                String pattern = "%" + query.toLowerCase(Locale.ROOT).replace("\\", "\\\\")
                        .replace("%", "\\%").replace("_", "\\_") + "%";
                var any = new ArrayList<Predicate>();
                any.add(cb.like(cb.lower(root.get("fullName")), pattern, '\\'));
                any.add(cb.equal(cb.lower(root.get("email")), query.toLowerCase(Locale.ROOT)));
                any.add(cb.equal(root.get("phone"), query));
                if (exactId != null) any.add(cb.equal(root.get("customerId"), exactId));
                all.add(cb.or(any.toArray(Predicate[]::new)));
            }
            return cb.and(all.toArray(Predicate[]::new));
        };
        return CustomerMapper.page(customers.findAll(spec, PageRequest.of(page, SIZE, Sort.by("customerId")))
                .map(CustomerMapper::summary));
    }

    @Transactional(readOnly = true)
    public CustomerDTO.Detail detail(Authentication actor, long id, int orderPage) {
        requireReader(actor); validateId(id); validatePage(orderPage);
        return detailOf(customers.findByCustomerIdAndDeletedAtIsNull(id)
                .filter(c -> FILTER_STATUSES.contains(c.getStatus())).orElseThrow(this::notFound), orderPage, hasRole(actor, "ADMIN"));
    }

    @Transactional
    public CustomerDTO.Detail update(Authentication actor, long id, String expected, String next, String reason, int orderPage) {
        Admin admin = requireAdmin(actor); validateId(id); validatePage(orderPage);
        if (next == null || !EDIT_STATUSES.contains(next) || expected == null || !EDIT_STATUSES.contains(expected))
            throw bad("Trạng thái tài khoản không hợp lệ.");
        if (reason == null || reason.strip().isEmpty() || reason.strip().length() > 500)
            throw bad("Vui lòng nhập lý do từ 1 đến 500 ký tự.");
        Customer c = customers.findManagementForUpdate(id).filter(x -> FILTER_STATUSES.contains(x.getStatus())).orElseThrow(this::notFound);
        if (!expected.equals(c.getStatus())) throw new BusinessException("Tài khoản đã thay đổi. Vui lòng tải lại.", HttpStatus.CONFLICT);
        if (expected.equals(next)) throw bad("Trạng thái mới phải khác trạng thái hiện tại.");
        if ("ACTIVE".equals(next) && c.getEmailVerifiedAt() == null) throw bad("Tài khoản phải xác thực email trước khi kích hoạt.");
        c.setStatus(next);
        c.advanceAuthVersion();
        history.saveAndFlush(new CustomerStatusHistory(c, admin, expected, next, reason.strip()));
        // Version stored in the same transaction as the status: old tokens remain revoked even after unlock.
        return detailOf(c, orderPage, true);
    }

    private CustomerDTO.Detail detailOf(Customer c, int orderPage, boolean admin) {
        List<CustomerDTO.StatusChange> changes = admin ? history.findTop10ByCustomerCustomerIdOrderByChangedAtDescIdDesc(c.getCustomerId())
                .stream().map(CustomerMapper::change).toList() : List.of();
        return CustomerMapper.detail(c, customers.findOrderHistory(c.getCustomerId(), PageRequest.of(orderPage, SIZE))
                .map(CustomerMapper::order), changes);
    }
    private void requireReader(Authentication actor) {
        if (hasRole(actor, "ADMIN")) { requireAdmin(actor); return; }
        if (hasRole(actor, "STAFF") && staff.findByEmailIgnoreCaseAndDeletedAtIsNull(actor.getName())
                .filter(s -> "ACTIVE".equals(s.getStatus())).isPresent()) return;
        throw forbidden();
    }
    private Admin requireAdmin(Authentication actor) {
        if (!hasRole(actor, "ADMIN")) throw forbidden();
        return admins.findByEmailIgnoreCaseAndDeletedAtIsNull(actor.getName())
                .filter(a -> "ACTIVE".equals(a.getStatus())).orElseThrow(CustomerManagementService::forbidden);
    }
    private static boolean hasRole(Authentication actor, String role) {
        return actor != null && actor.getAuthorities().stream().anyMatch(a -> a.getAuthority().equals("ROLE_" + role));
    }
    private static BusinessException forbidden() { return new BusinessException("Bạn không có quyền thực hiện thao tác này.", HttpStatus.FORBIDDEN); }
    private static BusinessException bad(String text) { return new BusinessException(text, HttpStatus.BAD_REQUEST); }
    private BusinessException notFound() { return new BusinessException("Không tìm thấy khách hàng.", HttpStatus.NOT_FOUND); }
    private static void validateId(long id) { if (id <= 0) throw bad("Mã khách hàng không hợp lệ."); }
    private static void validatePage(int page) { if (page < 0 || page > Integer.MAX_VALUE / SIZE) throw bad("Số trang không hợp lệ."); }
}
