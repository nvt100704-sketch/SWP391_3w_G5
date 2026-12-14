package com.bookstore.profile;

import java.time.LocalDate;

public record ProfileResponse(
        Long customerId,
        String email,
        String fullName,
        String phone,
        LocalDate dateOfBirth,
        String gender
) {
}
