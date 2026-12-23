package com.bookstore.service;
import com.bookstore.dto.request.ForgotPasswordRequest;
import com.bookstore.dto.request.LoginRequest;
import com.bookstore.dto.request.RegisterRequest;
import com.bookstore.dto.request.ResendOtpRequest;
import com.bookstore.dto.request.ResetPasswordRequest;
import com.bookstore.dto.request.VerifyEmailRequest;
import com.bookstore.dto.response.LoginResponse;
import com.bookstore.dto.response.MessageResponse;

import com.bookstore.exception.BusinessException;
import com.bookstore.security.JwtService;
import com.bookstore.security.TokenBlacklistService;
import com.bookstore.entity.Customer;
import com.bookstore.repository.CustomerRepository;
import com.bookstore.entity.Admin;
import com.bookstore.repository.AdminRepository;
import com.bookstore.entity.Staff;
import com.bookstore.repository.StaffRepository;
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
    private final TokenBlacklistService tokenBlacklistService;

    public AuthService(
            CustomerRepository customerRepository,
            AdminRepository adminRepository,
            StaffRepository staffRepository,
            PasswordEncoder passwordEncoder,
            OtpStore otpStore,
            EmailService emailService,
            JwtService jwtService,
            TokenBlacklistService tokenBlacklistService
    ) {
        this.customerRepository = customerRepository;
        this.adminRepository = adminRepository;
        this.staffRepository = staffRepository;
        this.passwordEncoder = passwordEncoder;
        this.otpStore = otpStore;
        this.emailService = emailService;
        this.jwtService = jwtService;
        this.tokenBlacklistService = tokenBlacklistService;
    }

    public MessageResponse register(RegisterRequest request) {
        if (!request.getPassword().equals(request.getConfirmPassword())) {
            throw new BusinessException("Mật khẩu xác nhận không khớp");
        }

        String normalizedEmail = request.getEmail().trim().toLowerCase();
        if (emailExistsAcrossRoles(normalizedEmail)) {
            throw new BusinessException("Email already exists");
        }

        long remaining = otpStore.remainingCooldownSeconds(normalizedEmail);
        if (remaining > 0) {
            throw new BusinessException(
                    "Vui lòng đợi " + remaining + " giây trước khi gửi lại mã OTP.",
                    HttpStatus.TOO_MANY_REQUESTS
            );
        }

        String passwordHash = passwordEncoder.encode(request.getPassword());
        String phone = StringUtils.hasText(request.getPhone()) ? request.getPhone().trim() : null;
        String otp = otpStore.savePendingRegistration(
                request.getFullName().trim(),
                normalizedEmail,
                phone,
                passwordHash
        );
        emailService.sendOtpEmail(normalizedEmail, otp);

        return new MessageResponse(
                "Đăng ký thành công. Vui lòng kiểm tra email để nhận mã OTP xác thực.",
                normalizedEmail
        );
    }

    @Transactional
    public MessageResponse verifyEmail(VerifyEmailRequest request) {
        String normalizedEmail = request.getEmail().trim().toLowerCase();
        Optional<Customer> existingOpt = customerRepository.findForProfileUpdate(normalizedEmail);

        if (existingOpt.isPresent()) {
            Customer existing = existingOpt.get();
            if ("LOCKED".equals(existing.getStatus()) || "INACTIVE".equals(existing.getStatus())) {
                throw new BusinessException("Tài khoản đang bị khóa hoặc ngừng hoạt động.", HttpStatus.FORBIDDEN);
            }
            if (isAlreadyVerified(existing)) {
                throw new BusinessException("Tài khoản đã được xác thực trước đó.", HttpStatus.BAD_REQUEST);
            }
            // Support activating pre-seeded PENDING_VERIFICATION accounts
            otpStore.verifyAndConsumePending(normalizedEmail, request.getOtp())
                    .orElseThrow(() -> new BusinessException("Mã OTP không hợp lệ hoặc đã hết hạn.", HttpStatus.BAD_REQUEST));
            existing.setStatus("ACTIVE");
            existing.setEmailVerifiedAt(LocalDateTime.now());
            customerRepository.save(existing);

            return new MessageResponse(
                    "Xác thực email thành công. Bạn có thể đăng nhập ngay bây giờ.",
                    normalizedEmail
            );
        }

        OtpStore.PendingRegistration pending = otpStore.verifyAndConsumePending(normalizedEmail, request.getOtp())
                .orElseThrow(() -> new BusinessException("Mã OTP không hợp lệ hoặc đã hết hạn.", HttpStatus.BAD_REQUEST));

        if (emailExistsAcrossRoles(normalizedEmail)) {
            throw new BusinessException("Email already exists");
        }

        Customer customer = new Customer();
        customer.setEmail(pending.email());
        customer.setPasswordHash(pending.passwordHash());
        customer.setFullName(pending.fullName());
        customer.setPhone(pending.phone());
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
        Optional<Customer> existingOpt = customerRepository.findByEmailIgnoreCaseAndDeletedAtIsNull(normalizedEmail);

        if (existingOpt.isPresent() && ("LOCKED".equals(existingOpt.get().getStatus()) ||
                "INACTIVE".equals(existingOpt.get().getStatus()))) {
            throw new BusinessException("Tài khoản đang bị khóa hoặc ngừng hoạt động.", HttpStatus.FORBIDDEN);
        }
        if (existingOpt.isPresent() && isAlreadyVerified(existingOpt.get())) {
            throw new BusinessException("Tài khoản đã được xác thực trước đó.", HttpStatus.BAD_REQUEST);
        }

        long remaining = otpStore.remainingCooldownSeconds(normalizedEmail);
        if (remaining > 0) {
            throw new BusinessException(
                    "Vui lòng đợi " + remaining + " giây trước khi gửi lại mã OTP.",
                    HttpStatus.TOO_MANY_REQUESTS
            );
        }

        String otp;
        if (otpStore.getPending(normalizedEmail).isPresent()) {
            otp = otpStore.refreshOtp(normalizedEmail);
        } else if (existingOpt.isPresent()) {
            Customer pendingCustomer = existingOpt.get();
            otp = otpStore.savePendingRegistration(
                    pendingCustomer.getFullName(),
                    pendingCustomer.getEmail(),
                    pendingCustomer.getPhone(),
                    pendingCustomer.getPasswordHash()
            );
        } else {
            throw new BusinessException(
                    "Không tìm thấy yêu cầu đăng ký cho email này.",
                    HttpStatus.NOT_FOUND
            );
        }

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

        String token = jwtService.generateToken(account.userId(), account.email(), account.role(), account.authVersion());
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

    public MessageResponse logout(String authorizationHeader, String email) {
        if (authorizationHeader != null && authorizationHeader.startsWith("Bearer ")) {
            String token = authorizationHeader.substring(7);
            JwtService.JwtClaims claims = jwtService.parseAndValidate(token);
            if (claims != null) {
                tokenBlacklistService.revoke(token, claims.expiresAt());
            }
        }
        return new MessageResponse("Đăng xuất thành công", email);
    }

    public MessageResponse forgotPassword(ForgotPasswordRequest request) {
        String normalizedEmail = request.getEmail().trim().toLowerCase();
        AccountMatch account = findAccountByEmail(normalizedEmail)
                .orElseThrow(() -> new BusinessException(
                        "Không tìm thấy tài khoản với email này.",
                        HttpStatus.NOT_FOUND
                ));

        if (!"ACTIVE".equals(account.status())) {
            throw new BusinessException(
                    "Tài khoản chưa xác thực hoặc hiện đang bị khóa.",
                    HttpStatus.FORBIDDEN
            );
        }

        long remaining = otpStore.remainingResetCooldownSeconds(normalizedEmail);
        if (remaining > 0) {
            throw new BusinessException(
                    "Vui lòng đợi " + remaining + " giây trước khi gửi lại mã OTP.",
                    HttpStatus.TOO_MANY_REQUESTS
            );
        }

        String otp = otpStore.generateResetOtp(normalizedEmail);
        emailService.sendPasswordResetOtpEmail(normalizedEmail, otp);

        return new MessageResponse(
                "Đã gửi mã OTP đặt lại mật khẩu tới email của bạn.",
                normalizedEmail
        );
    }

    @Transactional
    public MessageResponse resetPassword(ResetPasswordRequest request) {
        if (!request.getNewPassword().equals(request.getConfirmPassword())) {
            throw new BusinessException("Mật khẩu xác nhận không khớp", HttpStatus.BAD_REQUEST);
        }

        String normalizedEmail = request.getEmail().trim().toLowerCase();
        AccountMatch account = findAccountByEmail(normalizedEmail)
                .orElseThrow(() -> new BusinessException(
                        "Không tìm thấy tài khoản với email này.",
                        HttpStatus.NOT_FOUND
                ));

        if (!"ACTIVE".equals(account.status())) {
            throw new BusinessException(
                    "Tài khoản chưa xác thực hoặc hiện đang bị khóa.",
                    HttpStatus.FORBIDDEN
            );
        }

        if (!otpStore.verifyAndConsumeResetOtp(normalizedEmail, request.getOtp())) {
            throw new BusinessException("Mã OTP không hợp lệ hoặc đã hết hạn.", HttpStatus.BAD_REQUEST);
        }

        String encodedPassword = passwordEncoder.encode(request.getNewPassword());
        updatePasswordForRole(account.userId(), account.role(), encodedPassword);

        return new MessageResponse(
                "Đặt lại mật khẩu thành công. Bạn có thể đăng nhập bằng mật khẩu mới.",
                normalizedEmail
        );
    }

    private void updatePasswordForRole(Long userId, String role, String encodedPassword) {
        switch (role) {
            case "ADMIN" -> {
                Admin admin = adminRepository.findById(userId)
                        .orElseThrow(() -> new BusinessException("Không tìm thấy tài khoản.", HttpStatus.NOT_FOUND));
                admin.setPasswordHash(encodedPassword);
                admin.advanceAuthVersion();
                adminRepository.save(admin);
            }
            case "STAFF" -> {
                Staff staff = staffRepository.findById(userId)
                        .orElseThrow(() -> new BusinessException("Không tìm thấy tài khoản.", HttpStatus.NOT_FOUND));
                staff.setPasswordHash(encodedPassword);
                staff.advanceAuthVersion();
                staffRepository.save(staff);
            }
            default -> {
                Customer customer = customerRepository.findById(userId)
                        .orElseThrow(() -> new BusinessException("Không tìm thấy tài khoản.", HttpStatus.NOT_FOUND));
                customer.setPasswordHash(encodedPassword);
                customer.advanceAuthVersion();
                customerRepository.save(customer);
            }
        }
    }

    private boolean emailExistsAcrossRoles(String normalizedEmail) {
        return adminRepository.findByEmailIgnoreCaseAndDeletedAtIsNull(normalizedEmail).isPresent()
                || staffRepository.findByEmailIgnoreCaseAndDeletedAtIsNull(normalizedEmail).isPresent()
                || customerRepository.existsByEmailIgnoreCaseAndDeletedAtIsNull(normalizedEmail);
    }

    private Optional<AccountMatch> findAccountByEmail(String normalizedEmail) {
        Optional<Admin> admin = adminRepository.findByEmailIgnoreCaseAndDeletedAtIsNull(normalizedEmail);
        if (admin.isPresent()) {
            Admin a = admin.get();
            return Optional.of(new AccountMatch(a.getAdminId(), a.getEmail(), null, a.getPasswordHash(), a.getStatus(), "ADMIN", a.getAuthVersion()));
        }

        Optional<Staff> staff = staffRepository.findByEmailIgnoreCaseAndDeletedAtIsNull(normalizedEmail);
        if (staff.isPresent()) {
            Staff s = staff.get();
            return Optional.of(new AccountMatch(s.getStaffId(), s.getEmail(), null, s.getPasswordHash(), s.getStatus(), "STAFF", s.getAuthVersion()));
        }

        return customerRepository.findByEmailIgnoreCaseAndDeletedAtIsNull(normalizedEmail)
                .map(c -> new AccountMatch(c.getCustomerId(), c.getEmail(), c.getFullName(), c.getPasswordHash(), c.getStatus(), "CUSTOMER", c.getAuthVersion()));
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
            String role,
            long authVersion
    ) {
    }
}
