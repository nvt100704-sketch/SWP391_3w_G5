package com.bookstore.staff;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class StaffService {

    private static final int MAX_PAGE_SIZE = 50;
    private final StaffRepository staffRepository;

    public StaffService(StaffRepository staffRepository) {
        this.staffRepository = staffRepository;
    }

    @Transactional(readOnly = true)
    public PagedStaffResponse getStaffAccounts(int page, int size) {
        int safePage = Math.max(0, page);
        int safeSize = Math.min(Math.max(1, size), MAX_PAGE_SIZE);
        Pageable pageable = PageRequest.of(
                safePage,
                safeSize,
                Sort.by(Sort.Direction.DESC, "createdAt")
        );

        Page<Staff> staffPage = staffRepository.findByDeletedAtIsNull(pageable);

        return new PagedStaffResponse(
                staffPage.getContent().stream().map(this::toResponse).toList(),
                staffPage.getNumber(),
                staffPage.getSize(),
                staffPage.getTotalElements(),
                staffPage.getTotalPages()
        );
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