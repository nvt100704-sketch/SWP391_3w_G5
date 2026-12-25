package com.bookstore.dto.request;

import jakarta.validation.constraints.*;

import java.math.BigDecimal;

public record SaveProductRequest(
        @NotBlank(message = "Vui lòng nhập tên sản phẩm")
        @Size(max = 255, message = "Tên sản phẩm tối đa 255 ký tự")
        String name,

        @NotBlank(message = "Vui lòng chọn loại sản phẩm")
        @Pattern(regexp = "BOOK|STATIONERY", message = "Loại sản phẩm không hợp lệ")
        String productType,

        @NotNull(message = "Vui lòng chọn danh mục")
        @Positive(message = "Danh mục không hợp lệ")
        Long categoryId,

        @NotNull(message = "Vui lòng nhập giá bán")
        @DecimalMin(value = "0", message = "Giá bán phải từ 0 trở lên")
        @Digits(integer = 13, fraction = 2, message = "Giá bán tối đa 13 chữ số và 2 số thập phân")
        BigDecimal sellingPrice,
        String description,
        String imageUrl,

        @Size(max = 150, message = "Tên tác giả tối đa 150 ký tự")
        String authorName,

        @Size(max = 150, message = "Tên nhà xuất bản tối đa 150 ký tự")
        String publisherName,

        @Size(max = 150, message = "Tên thương hiệu tối đa 150 ký tự")
        String brandName
) {
}
