package com.bookstore.profile;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record UpdateProfileRequest(
        @NotBlank(message = "Họ và tên không được để trống")
        @Size(max = 150, message = "Họ và tên tối đa 150 ký tự")
        @Pattern(regexp = " *\\p{L}[\\p{L}\\p{M} .’'\\-]*", message = "Họ và tên chỉ được chứa chữ và dấu phân cách tên")
        String fullName,

        @Size(max = 20, message = "Số điện thoại tối đa 20 ký tự")
        @Pattern(regexp = "^$|^[0-9+\\-\\s]{9,20}$", message = "Số điện thoại không hợp lệ")
        String phone,

        @Size(max = 10, message = "Ngày sinh không hợp lệ")
        String dateOfBirth,

        @Pattern(regexp = "Nam|Nữ|Khác|", message = "Vui lòng chọn Nam, Nữ hoặc Khác")
        String gender
) {
}
