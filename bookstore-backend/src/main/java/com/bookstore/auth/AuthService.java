package com.bookstore.auth;

import com.bookstore.common.exception.BusinessException;
import com.bookstore.common.security.JwtService;
import com.bookstore.customer.Customer;
import com.bookstore.customer.CustomerRepository;
import com.bookstore.staff.Admin;
import com.bookstore.staff.AdminRepository;
import com.bookstore.staff.Staff;
import com.bookstore.staff.StaffRepository;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.time.LocalDateTime;
import java.util.Optional;

@Service
public class AuthService {

    private final CustomerRepository customerRepository;
    private final AdminRepository adminRepository;
    private final StaffRepository staffRepository;
    private final PasswordEncoder passwordEncoder;
    private final OtpStore otpStore;
    private final EmailService emailService;
    private final JwtService jwtService;

    public AuthService(
            CustomerRepository customerRepository,
            AdminRepository adminRepository,
            StaffRepository staffRepository,
            PasswordEncoder passwordEncoder,
            OtpStore otpStore,
            EmailService emailService,
            JwtService jwtService
    ) {
        this.customerRepository = customerRepository;
        this.adminRepository = adminRepository;
        this.staffRepository = staffRepository;
        this.passwordEncoder = passwordEncoder;
        this.otpStore = otpStore;
        this.emailService = emailService;
        this.jwtService = jwtService;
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

    @Transactional
    public MessageResponse verifyEmail(VerifyEmailRequest request) {
        String normalizedEmail = request.getEmail().trim().toLowerCase();
        Customer customer = findActiveOrPendingCustomer(normalizedEmail);

        if (isAlreadyVerified(customer)) {
            throw new BusinessException("Tài khoản đã được xác thực trước đó.", HttpStatus.BAD_REQUEST);
        }

        if (!otpStore.verifyAndConsume(normalizedEmail, request.getOtp())) {
            throw new BusinessException("Mã OTP không hợp lệ hoặc đã hết hạn.", HttpStatus.BAD_REQUEST);
        }

        customer.setStatus("ACTIVE");
        customer.setEmailVerifiedAt(LocalDateTime.now());
        customerRepository.save(customer);

        return new MessageResponse(
                "Xác thực email thành công. Bạn có thể đăng nhập ngay bây giờ.",
                normalizedEmail
        );
    }

    public MessageResponse resendOtp(ResendOtpRequest request) {
        String normalizedEmail = request.getEmail().trim().toLowerCase();
        Customer customer = findActiveOrPendingCustomer(normalizedEmail);

        if (isAlreadyVerified(customer)) {
            throw new BusinessException("Tài khoản đã được xác thực trước đó.", HttpStatus.BAD_REQUEST);
        }

        long remaining = otpStore.remainingCooldownSeconds(normalizedEmail);
        if (remaining > 0) {
            throw new BusinessException(
                    "Vui lòng đợi " + remaining + " giây trước khi gửi lại mã OTP.",
                    HttpStatus.TOO_MANY_REQUESTS
            );
        }

        String otp = otpStore.generateAndSave(normalizedEmail);
        emailService.sendOtpEmail(normalizedEmail, otp);

        return new MessageResponse(
                "Đã gửi lại mã OTP mới. Vui lòng kiểm tra email.",
                normalizedEmail
        );
    }

    public LoginResponse login(LoginRequest request) {
        String normalizedEmail = request.getEmail().trim().toLowerCase();
        AccountMatch account = findAccountByEmail(normalizedEmail)
                .orElseThrow(() -> new BusinessException(
                        "Email hoặc mật khẩu không chính xác",
                        HttpStatus.UNAUTHORIZED
                ));

        if (!passwordEncoder.matches(request.getPassword(), account.passwordHash())) {
            throw new BusinessException(
                    "Email hoặc mật khẩu không chính xác",
                    HttpStatus.UNAUTHORIZED
            );
        }

        if ("PENDING_VERIFICATION".equals(account.status())) {
            throw new BusinessException(
                    "Tài khoản chưa xác thực email. Vui lòng xác thực OTP trước khi đăng nhập.",
                    HttpStatus.FORBIDDEN
            );
        }

        if (!"ACTIVE".equals(account.status())) {
            throw new BusinessException(
                    "Tài khoản hiện đang bị khóa hoặc ngừng hoạt động.",
                    HttpStatus.FORBIDDEN
            );
        }

        String token = jwtService.generateToken(account.userId(), account.email(), account.role());
        return new LoginResponse(
                token,
                "Bearer",
                jwtService.getExpirationSeconds(),
                account.userId(),
                account.email(),
                account.fullName(),
                account.role()
        );
    }

    private Optional<AccountMatch> findAccountByEmail(String normalizedEmail) {
        Optional<Admin> admin = adminRepository.findByEmailIgnoreCaseAndDeletedAtIsNull(normalizedEmail);
        if (admin.isPresent()) {
            Admin a = admin.get();
            return Optional.of(new AccountMatch(a.getAdminId(), a.getEmail(), null, a.getPasswordHash(), a.getStatus(), "ADMIN"));
        }

        Optional<Staff> staff = staffRepository.findByEmailIgnoreCaseAndDeletedAtIsNull(normalizedEmail);
        if (staff.isPresent()) {
            Staff s = staff.get();
            return Optional.of(new AccountMatch(s.getStaffId(), s.getEmail(), null, s.getPasswordHash(), s.getStatus(), "STAFF"));
        }

        return customerRepository.findByEmailIgnoreCaseAndDeletedAtIsNull(normalizedEmail)
                .map(c -> new AccountMatch(c.getCustomerId(), c.getEmail(), c.getFullName(), c.getPasswordHash(), c.getStatus(), "CUSTOMER"));
    }

    private Customer findActiveOrPendingCustomer(String normalizedEmail) {
        return customerRepository.findByEmailIgnoreCaseAndDeletedAtIsNull(normalizedEmail)
                .orElseThrow(() -> new BusinessException(
                        "Không tìm thấy tài khoản với email này.",
                        HttpStatus.NOT_FOUND
                ));
    }

    private boolean isAlreadyVerified(Customer customer) {
        return "ACTIVE".equals(customer.getStatus()) || customer.getEmailVerifiedAt() != null;
    }

    private record AccountMatch(
            Long userId,
            String email,
            String fullName,
            String passwordHash,
            String status,
            String role
    ) {
    }
}
