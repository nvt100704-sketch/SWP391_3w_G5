package com.bookstore.service;

import com.bookstore.dto.request.CreateStaffRequest;
import com.bookstore.dto.request.UpdateStaffStatusRequest;
import com.bookstore.dto.response.PagedStaffResponse;
import com.bookstore.dto.response.StaffDetailResponse;
import com.bookstore.dto.response.StaffResponse;
import com.bookstore.entity.Admin;
import com.bookstore.entity.Staff;
import com.bookstore.exception.BusinessException;
import com.bookstore.repository.AdminRepository;
import com.bookstore.repository.CustomerRepository;
import com.bookstore.repository.StaffRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.List;
import java.time.LocalDateTime;

@Service
public class StaffService {

    private static final int MAX_PAGE_SIZE = 50;
    private final StaffRepository staffRepository;
    private final AdminRepository adminRepository;
    private final CustomerRepository customerRepository;
    private final PasswordEncoder passwordEncoder;

    public StaffService(
            StaffRepository staffRepository,
            AdminRepository adminRepository,
            CustomerRepository customerRepository,
            PasswordEncoder passwordEncoder) {
        this.staffRepository = staffRepository;
        this.adminRepository = adminRepository;
        this.customerRepository = customerRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @Transactional(readOnly = true)
    public PagedStaffResponse getStaffAccounts(String keyword, String status, int page, int size) {
        int safePage = Math.max(0, page);
        int safeSize = Math.min(Math.max(1, size), MAX_PAGE_SIZE);

        String cleanKeyword = (keyword == null) ? "" : keyword.trim();
        String cleanStatus = (status == null) ? "" : status.trim().toUpperCase();

        Sort newestFirst = Sort.by(Sort.Direction.DESC, "createdAt");
        Pageable pageable = PageRequest.of(safePage, safeSize, newestFirst);

        Page<Staff> staffPage = staffRepository.searchStaffAccounts(cleanKeyword, cleanStatus, pageable);

        List<StaffResponse> items = new ArrayList<>();
        for (Staff staff : staffPage.getContent()) {
            items.add(toResponse(staff));
        }

        return new PagedStaffResponse(
                items,
                staffPage.getNumber(),
                staffPage.getSize(),
                staffPage.getTotalElements(),
                staffPage.getTotalPages()
        );
    }

    @Transactional(readOnly = true)
    public StaffDetailResponse getStaffDetail(Long staffId) {
        Staff staff = getStaffOrThrow(staffId);
        Admin admin = staff.getManagedByAdmin();

        return new StaffDetailResponse(
                staff.getStaffId(),
                staff.getEmail(),
                staff.getStatus(),
                staff.getEmailVerifiedAt(),
                staff.getCreatedAt(),
                staff.getUpdatedAt(),
                admin != null ? admin.getAdminId() : null,
                admin != null ? admin.getEmail() : null
        );
    }

    @Transactional
    public StaffResponse createStaff(CreateStaffRequest request, String adminEmail) {
        Admin admin = getAdminOrThrow(adminEmail);
        String email = request.email().trim().toLowerCase();

        if (isEmailTaken(email)) {
            throw new BusinessException("Email đã tồn tại trong hệ thống", HttpStatus.CONFLICT);
        }

        Staff staff = new Staff();
        staff.setManagedByAdmin(admin);
        staff.setEmail(email);
        staff.setPasswordHash(passwordEncoder.encode(request.password()));
        staff.setStatus("ACTIVE");
        staff.setEmailVerifiedAt(LocalDateTime.now());

        Staff saved = staffRepository.save(staff);
        return toResponse(saved);
    }

    @Transactional
    public StaffResponse updateStaffStatus(Long staffId, UpdateStaffStatusRequest request, String adminEmail) {
        Admin admin = getAdminOrThrow(adminEmail);
        Staff staff = getStaffOrThrow(staffId);

        staff.setStatus(request.status().trim().toUpperCase());
        staff.setManagedByAdmin(admin);
        staff.advanceAuthVersion();

        Staff saved = staffRepository.save(staff);
        return toResponse(saved);
    }

    private Admin getAdminOrThrow(String adminEmail) {
        Admin admin = adminRepository.findByEmailIgnoreCaseAndDeletedAtIsNull(adminEmail).orElse(null);
        if (admin == null) {
            throw new BusinessException("Tài khoản quản trị không hợp lệ", HttpStatus.FORBIDDEN);
        }
        return admin;
    }

    private Staff getStaffOrThrow(Long staffId) {
        Staff staff = staffRepository.findByStaffIdAndDeletedAtIsNull(staffId).orElse(null);
        if (staff == null) {
            throw new BusinessException("Không tìm thấy tài khoản nhân viên", HttpStatus.NOT_FOUND);
        }
        return staff;
    }

    private boolean isEmailTaken(String email) {
        boolean inStaff = staffRepository.findByEmailIgnoreCaseAndDeletedAtIsNull(email).isPresent();
        boolean inAdmin = adminRepository.findByEmailIgnoreCaseAndDeletedAtIsNull(email).isPresent();
        boolean inCustomer = customerRepository.existsByEmailIgnoreCaseAndDeletedAtIsNull(email);
        return inStaff || inAdmin || inCustomer;
    }

    private StaffResponse toResponse(Staff staff) {
        return new StaffResponse(
                staff.getStaffId(),
                staff.getEmail(),
                staff.getStatus(),
                staff.getEmailVerifiedAt(),
                staff.getCreatedAt(),
                staff.getUpdatedAt()
        );
    }
}