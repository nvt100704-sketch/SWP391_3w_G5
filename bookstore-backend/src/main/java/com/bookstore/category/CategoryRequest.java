package com.bookstore.category;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public class CategoryRequest {

    @NotBlank(message = "Tên danh mục không được để trống")
    @Size(min = 2, max = 150, message = "Tên danh mục phải từ 2 đến 150 ký tự")
    @Pattern(
        regexp = "^(?=.*[\\p{L}])[\\p{L}0-9\\s&\\-_,./()]+$", 
        message = "Tên danh mục phải chứa chữ cái và không được chứa ký tự đặc biệt không hợp lệ")
    private String name;

    @Size(max = 1000, message = "Mô tả danh mục tối đa 1000 ký tự")
    private String description;

    @Pattern(
        regexp = "^(ACTIVE|INACTIVE)$", 
        message = "Trạng thái danh mục phải là 'ACTIVE' hoặc 'INACTIVE'")
    private String status;

    public String getName() {
        return name;
    }

    public void setName(String name) {
        this.name = name;
    }

    public String getDescription() {
        return description;
    }

    public void setDescription(String description) {
        this.description = description;
    }

    public String getStatus() {
        return status;
    }

    public void setStatus(String status) {
        this.status = status;
    }
}