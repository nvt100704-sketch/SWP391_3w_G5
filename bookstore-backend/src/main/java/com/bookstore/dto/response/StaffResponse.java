package com.bookstore.dto.response;

import java.time.LocalDateTime;

public record StaffResponse(
        Long staffId,
        String email,
        String status,
        LocalDateTime emailVerifiedAt,
        LocalDateTime createdAt,
        LocalDateTime updatedAt
) {}