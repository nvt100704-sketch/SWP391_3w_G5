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

    private static int page(String value) {
        try { return Integer.parseInt(value); } catch(NumberFormatException e) { throw new BusinessException("Số trang không hợp lệ.", HttpStatus.BAD_REQUEST); }
    }
}
