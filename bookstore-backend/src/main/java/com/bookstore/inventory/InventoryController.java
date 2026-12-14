package com.bookstore.inventory;

import org.springframework.data.domain.Page;
import jakarta.validation.Valid;
import org.springframework.security.core.Authentication;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/inventory")
public class InventoryController {
    private final InventoryService inventoryService;

    public InventoryController(InventoryService inventoryService) {
        this.inventoryService = inventoryService;
    }

    @GetMapping
    public Page<InventoryResponse> list(@RequestParam(defaultValue = "") String keyword,
                                        @RequestParam(defaultValue = "0") int page) {
        return inventoryService.list(keyword, page);
    }
    @PostMapping("/{productId}/receipts")
    @ResponseStatus(HttpStatus.CREATED)
    public void importStock(@PathVariable Long productId, @Valid @RequestBody ImportStockRequest request,
                            Authentication authentication) {
        boolean admin = authentication.getAuthorities().stream().anyMatch(role -> role.getAuthority().equals("ROLE_ADMIN"));
        inventoryService.importStock(productId, request, authentication.getName(), admin);
    }

}
