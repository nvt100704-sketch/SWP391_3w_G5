package com.bookstore.dto.response;

import java.time.LocalDate;

public record ProfileResponse(
        Long customerId,
        String email,
        String fullName,
        String phone,
        String address,
        LocalDate dateOfBirth,
        String gender
) {
}
