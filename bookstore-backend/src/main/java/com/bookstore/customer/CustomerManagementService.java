package com.bookstore.customer;

import com.bookstore.common.exception.BusinessException;
import com.bookstore.staff.Admin;
import com.bookstore.staff.AdminRepository;
import com.bookstore.staff.StaffRepository;
import jakarta.persistence.criteria.Predicate;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.util.ArrayList;
import java.util.Set;

@Service
public class CustomerManagementService {
    private static final int SIZE = 10;
    private static final Set<String> FILTER_STATUSES = Set.of("ACTIVE", "LOCKED");

    private final CustomerRepository customers;
    private final AdminRepository admins;
    private final StaffRepository staff;

    public CustomerManagementService(CustomerRepository customers, AdminRepository admins, StaffRepository staff) {
        this.customers = customers; this.admins = admins; this.staff = staff;
    }

    @Transactional(readOnly = true)
    public CustomerDTO.PageResponse<CustomerDTO.Summary> list(Authentication actor, int page) {
        requireReader(actor);
        validatePage(page);
        Specification<Customer> spec = (root, criteria, cb) -> {
            var all = new ArrayList<Predicate>();
            all.add(cb.isNull(root.get("deletedAt")));
            all.add(root.get("status").in(FILTER_STATUSES));
            return cb.and(all.toArray(Predicate[]::new));
        };
        return CustomerMapper.page(customers.findAll(spec, PageRequest.of(page, SIZE, Sort.by("customerId")))
                .map(CustomerMapper::summary));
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
    private static void validatePage(int page) { if (page < 0 || page > Integer.MAX_VALUE / SIZE) throw bad("Số trang không hợp lệ."); }
}
