package com.bookstore.staff;

import java.util.List;

public record PagedStaffResponse(
        List<StaffResponse> items,
        int page,
        int size,
        long totalElements,
        int totalPages
) {}