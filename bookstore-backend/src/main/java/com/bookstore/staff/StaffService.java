package com.bookstore.staff;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.bookstore.common.exception.BusinessException;

@Service
public class StaffService {

    private static final int MAX_PAGE_SIZE = 50;
    private final StaffRepository staffRepository;

    public StaffService(StaffRepository staffRepository) {
        this.staffRepository = staffRepository;
    }

    @Transactional(readOnly = true)
    public PagedStaffResponse getStaffAccounts(String keyword, String status, int page, int size) {
        int safePage = Math.max(0, page);
        int safeSize = Math.min(Math.max(1, size), MAX_PAGE_SIZE);
        String safeKeyword = keyword == null ? "" : keyword.strip();
        String safeStatus = status == null ? "" : status.strip().toUpperCase(java.util.Locale.ROOT);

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