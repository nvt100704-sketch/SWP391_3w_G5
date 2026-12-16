package com.bookstore.customer;

import com.bookstore.common.exception.BusinessException;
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
            @RequestParam(defaultValue="0") String page) {
        return service.list(actor, page(page));
    }

    @GetMapping({"/admin/customers/{id}", "/staff/customers/{id}"})
    public CustomerDTO.Detail detail(Authentication actor, @PathVariable String id,
            @RequestParam(defaultValue="0") String orderPage) {
        return service.detail(actor, id(id), page(orderPage));
    }

    private static int page(String value) {
        try { return Integer.parseInt(value); } catch(NumberFormatException e) { throw new BusinessException("Số trang không hợp lệ.", HttpStatus.BAD_REQUEST); }
    }
    private static long id(String value) {
        try { return Long.parseLong(value); } catch(NumberFormatException e) { throw new BusinessException("Mã khách hàng không hợp lệ.", HttpStatus.BAD_REQUEST); }
    }
}
