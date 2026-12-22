package com.bookstore.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record UpdateProfileRequest(
        @NotBlank(message = "Họ và tên không được để trống")
        @Size(max = 150, message = "Họ và tên tối đa 150 ký tự")
        @Pattern(regexp = " *\\p{L}[\\p{L}\\p{M} .’'\\-]*", message = "Họ và tên chỉ được chứa chữ và dấu phân cách tên")
        String fullName,

        @Pattern(regexp = "^$|^0[0-9]{9}$", message = "Số điện thoại phải gồm 10 chữ số và bắt đầu bằng 0")
        String phone,

        @Size(max = 500, message = "Địa chỉ tối đa 500 ký tự")
        String address,

        @NotBlank(message = "Vui lòng nhập ngày sinh")
        @Size(max = 10, message = "Ngày sinh không hợp lệ")
        String dateOfBirth,

        @Pattern(regexp = "Nam|Nữ|Khác|", message = "Vui lòng chọn Nam, Nữ hoặc Khác")
        String gender
) {
}
