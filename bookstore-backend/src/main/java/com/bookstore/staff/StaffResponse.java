package com.bookstore.staff;

import java.time.LocalDateTime;

public record StaffResponse(
        Long staffId,
        String email,
        String status,
        LocalDateTime emailVerifiedAt,
        LocalDateTime createdAt,
        LocalDateTime updatedAt
) {}