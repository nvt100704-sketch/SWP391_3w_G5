package com.bookstore.dto.response;

import java.time.LocalDateTime;

public record StaffDetailResponse(
        Long staffId,
        String email,
        String status,
        LocalDateTime emailVerifiedAt,
        LocalDateTime createdAt,
        LocalDateTime updatedAt,
        Long managedByAdminId,
        String managedByAdminEmail
) {
}