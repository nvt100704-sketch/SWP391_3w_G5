package com.bookstore.security;

import com.bookstore.repository.AdminRepository;
import com.bookstore.repository.CustomerRepository;
import com.bookstore.repository.StaffRepository;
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
    private final AdminRepository admins;
    private final StaffRepository staff;

    public JwtAuthenticationFilter(JwtService jwtService, TokenBlacklistService tokenBlacklistService,
                                   CustomerRepository customers, AdminRepository admins, StaffRepository staff) {
        this.jwtService = jwtService;
        this.tokenBlacklistService = tokenBlacklistService;
        this.customers = customers;
        this.admins = admins;
        this.staff = staff;
    }

    private boolean isCurrentSession(JwtService.JwtClaims claims) {
        return switch (claims.role()) {
            case "CUSTOMER" -> customers.findByCustomerIdAndDeletedAtIsNull(claims.userId())
                    .filter(c -> "ACTIVE".equals(c.getStatus()))
                    .filter(c -> c.getEmail().equalsIgnoreCase(claims.email()))
                    .filter(c -> c.getAuthVersion() == claims.authVersion())
                    .isPresent();
            case "ADMIN" -> admins.findById(claims.userId())
                    .filter(a -> a.getDeletedAt() == null)
                    .filter(a -> "ACTIVE".equals(a.getStatus()))
                    .filter(a -> a.getEmail().equalsIgnoreCase(claims.email()))
                    .filter(a -> a.getAuthVersion() == claims.authVersion())
                    .isPresent();
            case "STAFF" -> staff.findByStaffIdAndDeletedAtIsNull(claims.userId())
                    .filter(s -> "ACTIVE".equals(s.getStatus()))
                    .filter(s -> s.getEmail().equalsIgnoreCase(claims.email()))
                    .filter(s -> s.getAuthVersion() == claims.authVersion())
                    .isPresent();
            default -> false;
        };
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
                if (claims != null && isCurrentSession(claims) && SecurityContextHolder.getContext().getAuthentication() == null) {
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
