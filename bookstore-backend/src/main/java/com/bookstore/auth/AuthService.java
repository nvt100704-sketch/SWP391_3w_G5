package com.bookstore.auth;

import com.bookstore.common.exception.BusinessException;
import com.bookstore.customer.Customer;
import com.bookstore.customer.CustomerRepository;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

@Service
public class AuthService {

    private final CustomerRepository customerRepository;
    private final PasswordEncoder passwordEncoder;
    private final OtpStore otpStore;
    private final EmailService emailService;

    public AuthService(
            CustomerRepository customerRepository,
            PasswordEncoder passwordEncoder,
            OtpStore otpStore,
            EmailService emailService
    ) {
        this.customerRepository = customerRepository;
        this.passwordEncoder = passwordEncoder;
        this.otpStore = otpStore;
        this.emailService = emailService;
    }

    @Transactional
    public MessageResponse register(RegisterRequest request) {
        if (!request.getPassword().equals(request.getConfirmPassword())) {
            throw new BusinessException("Mật khẩu xác nhận không khớp");
        }

        String normalizedEmail = request.getEmail().trim().toLowerCase();
        if (customerRepository.existsByEmailIgnoreCaseAndDeletedAtIsNull(normalizedEmail)) {
            throw new BusinessException("Email already exists");
        }

        Customer customer = new Customer();
        customer.setEmail(normalizedEmail);
        customer.setPasswordHash(passwordEncoder.encode(request.getPassword()));
        customer.setFullName(request.getFullName().trim());
        customer.setPhone(StringUtils.hasText(request.getPhone()) ? request.getPhone().trim() : null);
        customer.setStatus("PENDING_VERIFICATION");
        customer.setEmailVerifiedAt(null);

        customerRepository.save(customer);

        String otp = otpStore.generateAndSave(normalizedEmail);
        emailService.sendOtpEmail(normalizedEmail, otp);

        return new MessageResponse(
                "Đăng ký thành công. Vui lòng kiểm tra email để nhận mã OTP xác thực.",
                normalizedEmail
        );
    }
}
