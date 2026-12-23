package com.bookstore.security;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.HttpStatusEntryPoint;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import java.util.Arrays;
import java.util.List;

@Configuration
@EnableWebSecurity
@EnableMethodSecurity
public class SecurityConfig {

    @Value("${app.cors.allowed-origins:http://localhost:5173}")
    private String allowedOrigins;

    private final JwtAuthenticationFilter jwtAuthenticationFilter;

    public SecurityConfig(JwtAuthenticationFilter jwtAuthenticationFilter) {
        this.jwtAuthenticationFilter = jwtAuthenticationFilter;
    }

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
        http
                .csrf(AbstractHttpConfigurer::disable)
                .cors(cors -> cors.configurationSource(corsConfigurationSource()))
                .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .exceptionHandling(ex -> ex
                        .authenticationEntryPoint(new HttpStatusEntryPoint(HttpStatus.UNAUTHORIZED))
                        .accessDeniedHandler((request, response, denied) ->
                                response.setStatus(HttpStatus.FORBIDDEN.value()))
                )
                .authorizeHttpRequests(auth -> auth
                        .requestMatchers(
                                "/api/auth/register",
                                "/api/auth/verify-email",
                                "/api/auth/resend-otp",
                                "/api/auth/login",
                                "/api/auth/forgot-password",
                                "/api/auth/reset-password"
                        ).permitAll()
                        .requestMatchers(HttpMethod.GET, "/api/staff/customers", "/api/staff/customers/*").hasRole("STAFF")
                        .requestMatchers(HttpMethod.GET, "/api/admin/customers", "/api/admin/customers/*").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.PATCH, "/api/admin/customers/*/status").hasRole("ADMIN")
                        .requestMatchers("/api/staff/customers", "/api/staff/customers/**",
                                "/api/admin/customers", "/api/admin/customers/**").denyAll()
                        .requestMatchers("/api/cart", "/api/cart/**").hasRole("CUSTOMER")
                        .requestMatchers(HttpMethod.GET, "/api/payments/vnpay/ipn", "/api/payments/vnpay/return").permitAll()
                        .requestMatchers("/api/orders", "/api/orders/**").hasRole("CUSTOMER")
                        .requestMatchers("/api/customer/notifications", "/api/customer/notifications/**").hasRole("CUSTOMER")
                        .requestMatchers("/api/staff/notifications", "/api/staff/notifications/**").hasRole("STAFF")
                        .requestMatchers(HttpMethod.GET, "/api/staff/orders", "/api/staff/orders/**").hasRole("STAFF")
                        .requestMatchers(HttpMethod.GET, "/api/admin/orders", "/api/admin/orders/**").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.PATCH, "/api/staff/orders/*/status").hasRole("STAFF")
                        .requestMatchers(HttpMethod.PATCH, "/api/admin/orders/*/status").hasRole("ADMIN")
                        .requestMatchers("/api/staff/orders", "/api/staff/orders/**",
                                "/api/admin/orders", "/api/admin/orders/**").denyAll()
                        .requestMatchers(HttpMethod.GET,
                                "/api/products",
                                "/api/products/**",
                                "/api/categories",
                                "/api/vouchers/available"
                        ).permitAll()
                        .requestMatchers(HttpMethod.GET, "/api/categories/paged").hasAnyRole("ADMIN", "STAFF")
                        .requestMatchers("/api/admin/categories", "/api/admin/categories/**").hasAnyRole("ADMIN", "STAFF")
                        .requestMatchers(HttpMethod.POST, "/api/categories", "/api/categories/**").hasAnyRole("ADMIN", "STAFF")
                        .requestMatchers(HttpMethod.PUT, "/api/categories", "/api/categories/**").hasAnyRole("ADMIN", "STAFF")
                        .requestMatchers(HttpMethod.PATCH, "/api/categories", "/api/categories/**").hasAnyRole("ADMIN", "STAFF")
                        .requestMatchers(HttpMethod.DELETE, "/api/categories", "/api/categories/**").hasAnyRole("ADMIN", "STAFF")
                        .requestMatchers("/api/staff/products", "/api/staff/products/**").hasAnyRole("STAFF", "ADMIN")
                        .requestMatchers("/api/admin/products", "/api/admin/products/**").hasRole("ADMIN")
                        .requestMatchers("/api/inventory/receipts/*/review").hasRole("ADMIN")
                        .requestMatchers("/api/inventory", "/api/inventory/**").hasAnyRole("STAFF", "ADMIN")
                        .requestMatchers("/api/profile/**").hasRole("CUSTOMER")
                        .requestMatchers("/api/reviews", "/api/reviews/**").hasRole("CUSTOMER")
                        .requestMatchers(HttpMethod.POST, "/api/vouchers/*/save").hasRole("CUSTOMER")
                        .requestMatchers(HttpMethod.GET, "/api/vouchers/saved").hasRole("CUSTOMER")
                        .requestMatchers(HttpMethod.POST, "/api/vouchers/apply").hasRole("CUSTOMER")
                        .requestMatchers("/api/admin/vouchers", "/api/admin/vouchers/**")
                        .hasRole("ADMIN")
                        .requestMatchers("/api/admin/reviews", "/api/admin/reviews/**")
                        .hasAnyRole("ADMIN", "STAFF")
                        .requestMatchers("/api/admin/staff", "/api/admin/staff/**").hasRole("ADMIN")
                        .requestMatchers("/api/admin/statistics", "/api/admin/statistics/**").hasRole("ADMIN")
                        .anyRequest().authenticated())
                .addFilterBefore(jwtAuthenticationFilter, UsernamePasswordAuthenticationFilter.class);
        return http.build();
    }

    @Bean
    public CorsConfigurationSource corsConfigurationSource() {
        CorsConfiguration config = new CorsConfiguration();
        List<String> origins = Arrays.stream(allowedOrigins.split(","))
                .map(String::trim)
                .filter(origin -> !origin.isEmpty())
                .toList();
        config.setAllowedOrigins(origins);
        config.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"));
        config.setAllowedHeaders(List.of("*"));
        config.setAllowCredentials(true);

        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", config);
        return source;
    }
}
