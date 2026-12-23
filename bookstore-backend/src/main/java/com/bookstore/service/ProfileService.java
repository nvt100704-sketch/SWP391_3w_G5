package com.bookstore.service;
import com.bookstore.dto.request.ChangePasswordRequest;
import com.bookstore.dto.request.UpdateProfileRequest;
import com.bookstore.dto.response.ProfileResponse;

import com.bookstore.exception.BusinessException;
import com.bookstore.entity.Customer;
import com.bookstore.repository.CustomerRepository;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.time.LocalDate;
import java.time.ZoneId;
import java.time.format.DateTimeParseException;
import java.util.Optional;

@Service
public class ProfileService {

    private final CustomerRepository customerRepository;
    private final PasswordEncoder passwordEncoder;

    public ProfileService(CustomerRepository customerRepository, PasswordEncoder passwordEncoder) {
        this.customerRepository = customerRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @Transactional(readOnly = true)
    public ProfileResponse getOwnProfile(String email) {
        Customer customer = requireActive(customerRepository.findByEmailIgnoreCaseAndDeletedAtIsNull(email));
        return toResponse(customer);
    }

    @Transactional
    public ProfileResponse updateOwnProfile(String email, UpdateProfileRequest request) {
        LocalDate dateOfBirth = parseDateOfBirth(request.dateOfBirth());
        Customer customer = requireActive(customerRepository.findForProfileUpdate(email));
        customer.setFullName(request.fullName().trim());
        customer.setPhone(StringUtils.hasText(request.phone()) ? request.phone().trim() : null);
        customer.setAddress(StringUtils.hasText(request.address()) ? request.address().trim() : null);
        customer.setDateOfBirth(dateOfBirth);
        customer.setGender(StringUtils.hasText(request.gender()) ? request.gender().trim() : null);
        return toResponse(customer);
    }

    @Transactional
    public void changePassword(String email, ChangePasswordRequest request) {
        if (!request.newPassword().equals(request.confirmPassword())) {
            throw new BusinessException("Mật khẩu xác nhận không khớp");
        }

        Customer customer = requireActive(customerRepository.findForProfileUpdate(email));
        String passwordHash = customer.getPasswordHash();
        if (!passwordEncoder.matches(request.currentPassword(), passwordHash)) {
            throw new BusinessException("Mật khẩu hiện tại không chính xác");
        }
        if (passwordEncoder.matches(request.newPassword(), passwordHash)) {
            throw new BusinessException("Mật khẩu mới phải khác mật khẩu hiện tại");
        }

        customer.setPasswordHash(passwordEncoder.encode(request.newPassword()));
        customer.advanceAuthVersion();
    }

    private Customer requireActive(Optional<Customer> result) {
        Customer customer = result.orElseThrow(() -> new BusinessException(
                "Không tìm thấy hồ sơ khách hàng", HttpStatus.NOT_FOUND));
        if (!"ACTIVE".equals(customer.getStatus())) {
            throw new BusinessException("Tài khoản hiện đang bị khóa hoặc ngừng hoạt động", HttpStatus.FORBIDDEN);
        }
        return customer;
    }

    private LocalDate parseDateOfBirth(String value) {
        if (!StringUtils.hasText(value)) {
            return null;
        }
        LocalDate dateOfBirth;
        try {
            dateOfBirth = LocalDate.parse(value);
        } catch (DateTimeParseException exception) {
            throw new BusinessException("Ngày sinh không hợp lệ");
        }

        LocalDate today = LocalDate.now(ZoneId.of("Asia/Ho_Chi_Minh"));
        if (dateOfBirth.getYear() < 1 || dateOfBirth.isAfter(today)) {
            throw new BusinessException("Ngày sinh không hợp lệ");
        }
        if (dateOfBirth.isAfter(today.minusYears(16))) {
            throw new BusinessException("Khách hàng phải đủ 16 tuổi");
        }
        if (!dateOfBirth.isAfter(today.minusYears(131))) {
            throw new BusinessException("Tuổi khách hàng không được vượt quá 130");
        }
        return dateOfBirth;
    }

    private ProfileResponse toResponse(Customer customer) {
        return new ProfileResponse(
                customer.getCustomerId(),
                customer.getEmail(),
                customer.getFullName(),
                customer.getPhone(),
                customer.getAddress(),
                customer.getDateOfBirth(),
                customer.getGender()
        );
    }
}
