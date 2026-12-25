package com.bookstore.controller;

import com.bookstore.dto.request.CreateStaffRequest;
import com.bookstore.dto.request.UpdateStaffStatusRequest;
import com.bookstore.dto.response.PagedStaffResponse;
import com.bookstore.dto.response.StaffDetailResponse;
import com.bookstore.dto.response.StaffResponse;
import com.bookstore.service.StaffService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.security.Principal;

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
            Principal principal) {
        StaffResponse created = staffService.createStaff(request, principal.getName());
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }

    @PatchMapping("/{id}/status")
    public ResponseEntity<StaffResponse> updateStaffStatus(
            @PathVariable("id") Long id,
            @Valid @RequestBody UpdateStaffStatusRequest request,
            Principal principal) {
        return ResponseEntity.ok(staffService.updateStaffStatus(id, request, principal.getName()));
    }
}