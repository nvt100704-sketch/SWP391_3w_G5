package com.bookstore.dto.response;

import java.util.List;

public record PagedStaffResponse(
        List<StaffResponse> items,
        int page,
        int size,
        long totalElements,
        int totalPages
) {}