package com.bookstore.profile;

import com.bookstore.common.exception.BusinessException;
import com.bookstore.customer.Customer;
import com.bookstore.customer.CustomerRepository;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.time.LocalDate;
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
        try {
            return LocalDate.parse(value);
        } catch (DateTimeParseException exception) {
            throw new BusinessException("Ngày sinh không hợp lệ");
        }
    }

    private ProfileResponse toResponse(Customer customer) {
        return new ProfileResponse(
                customer.getCustomerId(),
                customer.getEmail(),
                customer.getFullName(),
                customer.getPhone(),
                customer.getDateOfBirth(),
                customer.getGender()
        );
    }
}
