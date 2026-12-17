package com.bookstore.common.security;

import com.bookstore.customer.CustomerRepository;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.HttpHeaders;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.List;

@Component
public class JwtAuthenticationFilter extends OncePerRequestFilter {

    private final JwtService jwtService;
    private final TokenBlacklistService tokenBlacklistService;

    private final CustomerRepository customers;

    public JwtAuthenticationFilter(JwtService jwtService, TokenBlacklistService tokenBlacklistService,
                                   CustomerRepository customers) {
        this.jwtService = jwtService;
        this.tokenBlacklistService = tokenBlacklistService;
        this.customers = customers;
    }

    private boolean isCurrentCustomerSession(JwtService.JwtClaims claims) {
        if (!"CUSTOMER".equals(claims.role())) return true;
        return customers.findByCustomerIdAndDeletedAtIsNull(claims.userId())
                .filter(c -> "ACTIVE".equals(c.getStatus()))
                .filter(c -> c.getEmail().equalsIgnoreCase(claims.email()))
                .filter(c -> c.getAuthVersion() == claims.authVersion())
                .isPresent();
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain
    ) throws ServletException, IOException {
        String authHeader = request.getHeader(HttpHeaders.AUTHORIZATION);
        if (authHeader != null && authHeader.startsWith("Bearer ")) {
            String token = authHeader.substring(7);
            if (!tokenBlacklistService.isRevoked(token)) {
                JwtService.JwtClaims claims = jwtService.parseAndValidate(token);
                if (claims != null && isCurrentCustomerSession(claims) && SecurityContextHolder.getContext().getAuthentication() == null) {
                    UsernamePasswordAuthenticationToken authentication =
                            new UsernamePasswordAuthenticationToken(
                                    claims.email(),
                                    null,
                                    List.of(new SimpleGrantedAuthority("ROLE_" + claims.role()))
                            );
                    SecurityContextHolder.getContext().setAuthentication(authentication);
                }
            }
        }
        filterChain.doFilter(request, response);
    }
}
