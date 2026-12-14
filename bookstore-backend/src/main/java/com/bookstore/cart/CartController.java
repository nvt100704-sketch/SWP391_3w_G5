package com.bookstore.cart;

import org.springframework.security.core.Authentication;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import java.util.List;

@RestController
@RequestMapping("/api/cart")
public class CartController {
    private final CartService cartService;
    public CartController(CartService cartService) { this.cartService = cartService; }
    @GetMapping
    public List<CartItemResponse> view(Authentication authentication) { return cartService.view(authentication.getName()); }
    @DeleteMapping("/items/{itemId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void remove(Authentication authentication, @PathVariable Long itemId) { cartService.remove(authentication.getName(), itemId); }

    @PostMapping("/items")
    @ResponseStatus(HttpStatus.CREATED)
    public void add(Authentication authentication, @Valid @RequestBody AddCartItemRequest request) { cartService.add(authentication.getName(), request); }

}
