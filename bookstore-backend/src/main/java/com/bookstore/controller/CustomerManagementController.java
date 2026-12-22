package com.bookstore.controller;
import com.bookstore.dto.response.CustomerDTO;
import com.bookstore.service.CustomerManagementService;

import com.bookstore.exception.BusinessException;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api")
public class CustomerManagementController {
    private final CustomerManagementService service;
    public CustomerManagementController(CustomerManagementService service) { this.service = service; }

    @GetMapping({"/admin/customers", "/staff/customers"})
    public CustomerDTO.PageResponse<CustomerDTO.Summary> list(Authentication actor,
            @RequestParam(defaultValue="0") String page,
            @RequestParam(defaultValue="") String keyword,
            @RequestParam(defaultValue="") String status) {
        return service.list(actor, page(page), keyword, status);
    }

    @GetMapping({"/admin/customers/{id}", "/staff/customers/{id}"})
    public CustomerDTO.Detail detail(Authentication actor, @PathVariable String id,
            @RequestParam(defaultValue="0") String orderPage) {
        return service.detail(actor, id(id), page(orderPage));
    }

    public record StatusRequest(String expectedStatus, String status, String reason) {}
    @PatchMapping("/admin/customers/{id}/status")
    public CustomerDTO.Detail update(Authentication actor, @PathVariable String id,
            @RequestParam(defaultValue="0") String orderPage, @RequestBody(required=false) StatusRequest request) {
        if (request == null) throw new BusinessException("Dữ liệu không hợp lệ.", HttpStatus.BAD_REQUEST);
        return service.update(actor, id(id), request.expectedStatus(), request.status(), request.reason(), page(orderPage));
    }
    private static int page(String value) {
        try { return Integer.parseInt(value); } catch(NumberFormatException e) { throw new BusinessException("Số trang không hợp lệ.", HttpStatus.BAD_REQUEST); }
    }
    private static long id(String value) {
        try { return Long.parseLong(value); } catch(NumberFormatException e) { throw new BusinessException("Mã khách hàng không hợp lệ.", HttpStatus.BAD_REQUEST); }
    }
}
