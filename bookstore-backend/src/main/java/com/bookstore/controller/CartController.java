package com.bookstore.controller;
import com.bookstore.dto.request.AddCartItemRequest;
import com.bookstore.dto.request.SelectCartItemRequest;
import com.bookstore.dto.request.UpdateCartItemRequest;
import com.bookstore.dto.response.CartResponse;
import com.bookstore.service.CartService;

import org.springframework.security.core.Authentication;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/cart")
public class CartController {
    private final CartService cartService;
    public CartController(CartService cartService) { this.cartService = cartService; }
    @GetMapping("/count")
    public long count(Authentication authentication) {
        return cartService.count(authentication.getName());
    }

    @GetMapping
    public CartResponse view(Authentication authentication) { return cartService.view(authentication.getName()); }
    @DeleteMapping("/items/{itemId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void remove(Authentication authentication, @PathVariable Long itemId) { cartService.remove(authentication.getName(), itemId); }

    @PostMapping("/items")
    @ResponseStatus(HttpStatus.CREATED)
    public void add(Authentication authentication, @Valid @RequestBody AddCartItemRequest request) { cartService.add(authentication.getName(), request); }

    @PatchMapping("/items/{itemId}/quantity")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void updateQuantity(Authentication authentication, @PathVariable Long itemId, @Valid @RequestBody UpdateCartItemRequest request) {
        cartService.updateQuantity(authentication.getName(), itemId, request);
    }

    @PatchMapping("/items/selection")
    public CartResponse selectAll(Authentication authentication, @Valid @RequestBody SelectCartItemRequest request) {
        return cartService.selectAll(authentication.getName(), request);
    }

    @PatchMapping("/items/{itemId}/selection")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void select(Authentication authentication, @PathVariable Long itemId, @Valid @RequestBody SelectCartItemRequest request) {
        cartService.select(authentication.getName(), itemId, request);
    }

}
