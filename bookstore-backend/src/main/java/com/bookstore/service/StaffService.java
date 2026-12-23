package com.bookstore.service;
import com.bookstore.dto.request.CreateStaffRequest;
import com.bookstore.dto.request.UpdateStaffStatusRequest;
import com.bookstore.dto.response.PagedStaffResponse;
import com.bookstore.dto.response.StaffDetailResponse;
import com.bookstore.dto.response.StaffResponse;
import com.bookstore.entity.Admin;
import com.bookstore.entity.Staff;
import com.bookstore.repository.AdminRepository;
import com.bookstore.repository.CustomerRepository;
import com.bookstore.repository.StaffRepository;

import com.bookstore.exception.BusinessException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Locale;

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
        String safeKeyword = keyword == null ? "" : keyword.strip();
        String safeStatus = status == null ? "" : status.strip().toUpperCase(Locale.ROOT);

        Pageable pageable = PageRequest.of(
                safePage,
                safeSize,
                Sort.by(Sort.Direction.DESC, "createdAt")
        );

        Page<Staff> staffPage = staffRepository.searchStaffAccounts(safeKeyword, safeStatus, pageable);

        return new PagedStaffResponse(
                staffPage.getContent().stream().map(this::toResponse).toList(),
                staffPage.getNumber(),
                staffPage.getSize(),
                staffPage.getTotalElements(),
                staffPage.getTotalPages()
        );
    }

    @Transactional(readOnly = true)
    public StaffDetailResponse getStaffDetail(Long staffId) {
        Staff staff = staffRepository.findByStaffIdAndDeletedAtIsNull(staffId)
                .orElseThrow(() -> new BusinessException("Không tìm thấy tài khoản nhân viên", HttpStatus.NOT_FOUND));

        Admin admin = staff.getManagedByAdmin();
        return new StaffDetailResponse(
                staff.getStaffId(),
                staff.getEmail(),
                staff.getStatus(),
                staff.getEmailVerifiedAt(),
                staff.getCreatedAt(),
                staff.getUpdatedAt(),
                admin != null ? admin.getAdminId() : null,
                admin != null ? admin.getEmail() : null);
    }

    @Transactional
    public StaffResponse createStaff(CreateStaffRequest request, String adminEmail) {
        Admin admin = adminRepository.findByEmailIgnoreCaseAndDeletedAtIsNull(adminEmail)
                .orElseThrow(() -> new BusinessException("Tài khoản quản trị không hợp lệ", HttpStatus.FORBIDDEN));

        String normalizedEmail = request.email().strip().toLowerCase(Locale.ROOT);
        if (staffRepository.findByEmailIgnoreCaseAndDeletedAtIsNull(normalizedEmail).isPresent()
                || adminRepository.findByEmailIgnoreCaseAndDeletedAtIsNull(normalizedEmail).isPresent()
                || customerRepository.existsByEmailIgnoreCaseAndDeletedAtIsNull(normalizedEmail)) {
            throw new BusinessException("Email đã tồn tại trong hệ thống", HttpStatus.CONFLICT);
        }

        Staff staff = new Staff();
        staff.setManagedByAdmin(admin);
        staff.setEmail(normalizedEmail);
        staff.setPasswordHash(passwordEncoder.encode(request.password()));
        staff.setStatus("ACTIVE");

        Staff saved = staffRepository.save(staff);
        return toResponse(saved);
    }

    @Transactional
    public StaffResponse updateStaffStatus(Long staffId, UpdateStaffStatusRequest request, String adminEmail) {
        Admin admin = adminRepository.findByEmailIgnoreCaseAndDeletedAtIsNull(adminEmail)
                .orElseThrow(() -> new BusinessException("Tài khoản quản trị không hợp lệ", HttpStatus.FORBIDDEN));

        Staff staff = staffRepository.findByStaffIdAndDeletedAtIsNull(staffId)
                .orElseThrow(() -> new BusinessException("Không tìm thấy tài khoản nhân viên", HttpStatus.NOT_FOUND));

        String nextStatus = request.status().strip().toUpperCase(Locale.ROOT);
        staff.setStatus(nextStatus);
        staff.setManagedByAdmin(admin);
        staff.advanceAuthVersion();

        Staff saved = staffRepository.save(staff);
        return toResponse(saved);
    }

    private StaffResponse toResponse(Staff staff) {
        return new StaffResponse(
                staff.getStaffId(),
                staff.getEmail(),
                staff.getStatus(),
                staff.getEmailVerifiedAt(),
                staff.getCreatedAt(),
                staff.getUpdatedAt());
    }
}