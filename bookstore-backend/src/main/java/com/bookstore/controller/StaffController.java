package com.bookstore.controller;
import com.bookstore.dto.request.CreateStaffRequest;
import com.bookstore.dto.request.UpdateStaffStatusRequest;
import com.bookstore.dto.response.PagedStaffResponse;
import com.bookstore.dto.response.StaffDetailResponse;
import com.bookstore.dto.response.StaffResponse;
import com.bookstore.service.StaffService;

import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/admin/staff")
@PreAuthorize("hasRole('ADMIN')")
public class StaffController {

    private final StaffService staffService;

    public StaffController(StaffService staffService) {
        this.staffService = staffService;
    }

    @GetMapping("/{id}")
    public ResponseEntity<StaffDetailResponse> getStaffDetail(@PathVariable("id") Long id) {
        return ResponseEntity.ok(staffService.getStaffDetail(id));
    }

    @GetMapping
    public ResponseEntity<PagedStaffResponse> getStaffAccounts(
            @RequestParam(name = "keyword", defaultValue = "") String keyword,
            @RequestParam(name = "status", defaultValue = "") String status,
            @RequestParam(name = "page", defaultValue = "0") int page,
            @RequestParam(name = "size", defaultValue = "10") int size) {
        return ResponseEntity.ok(staffService.getStaffAccounts(keyword, status, page, size));
    }

    @PostMapping
    public ResponseEntity<StaffResponse> createStaff(
            @Valid @RequestBody CreateStaffRequest request,
            java.security.Principal principal) {
        return ResponseEntity.status(org.springframework.http.HttpStatus.CREATED)
                .body(staffService.createStaff(request, principal.getName()));
    }

    @PatchMapping("/{id}/status")
    public ResponseEntity<StaffResponse> updateStaffStatus(
            @PathVariable("id") Long id,
            @jakarta.validation.Valid @RequestBody UpdateStaffStatusRequest request,
            java.security.Principal principal) {
        return ResponseEntity.ok(staffService.updateStaffStatus(id, request, principal.getName()));
    }
}