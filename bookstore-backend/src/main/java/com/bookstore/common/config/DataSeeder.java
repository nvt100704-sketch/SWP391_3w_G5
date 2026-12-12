package com.bookstore.common.config;

import com.bookstore.customer.Customer;
import com.bookstore.customer.CustomerRepository;
import com.bookstore.staff.Admin;
import com.bookstore.staff.AdminRepository;
import com.bookstore.staff.Staff;
import com.bookstore.staff.StaffRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;

@Component
@Profile("!test")
public class DataSeeder implements CommandLineRunner {

    private static final Logger log = LoggerFactory.getLogger(DataSeeder.class);
    private static final String DEV_PASSWORD = "Password123!";

    private final AdminRepository adminRepository;
    private final StaffRepository staffRepository;
    private final CustomerRepository customerRepository;
    private final PasswordEncoder passwordEncoder;

    public DataSeeder(
            AdminRepository adminRepository,
            StaffRepository staffRepository,
            CustomerRepository customerRepository,
            PasswordEncoder passwordEncoder
    ) {
        this.adminRepository = adminRepository;
        this.staffRepository = staffRepository;
        this.customerRepository = customerRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @Override
    @Transactional
    public void run(String... args) {
        LocalDateTime now = LocalDateTime.now();

        Admin admin = seedAdmin(now);
        seedStaff(admin, now);
        seedCustomer("customer@bookstore.vn", "Nguyen Van Khach", "0901234567", "ACTIVE", now);
        seedCustomer("pending@bookstore.vn", "Tran Thi Cho", "0909876543", "PENDING_VERIFICATION", null);

        log.info("[DEV-SEEDER] Dev sample accounts verified/seeded.");
    }

    private Admin seedAdmin(LocalDateTime verifiedAt) {
        String email = "admin@bookstore.vn";
        return adminRepository.findByEmailIgnoreCaseAndDeletedAtIsNull(email)
                .map(existing -> {
                    if (!passwordEncoder.matches(DEV_PASSWORD, existing.getPasswordHash())) {
                        existing.setPasswordHash(passwordEncoder.encode(DEV_PASSWORD));
                        return adminRepository.save(existing);
                    }
                    return existing;
                })
                .orElseGet(() -> {
                    Admin admin = new Admin();
                    admin.setEmail(email);
                    admin.setPasswordHash(passwordEncoder.encode(DEV_PASSWORD));
                    admin.setStatus("ACTIVE");
                    admin.setEmailVerifiedAt(verifiedAt);
                    return adminRepository.save(admin);
                });
    }

    private void seedStaff(Admin admin, LocalDateTime verifiedAt) {
        String email = "staff@bookstore.vn";
        staffRepository.findByEmailIgnoreCaseAndDeletedAtIsNull(email)
                .ifPresentOrElse(existing -> {
                    if (!passwordEncoder.matches(DEV_PASSWORD, existing.getPasswordHash())) {
                        existing.setPasswordHash(passwordEncoder.encode(DEV_PASSWORD));
                        staffRepository.save(existing);
                    }
                }, () -> {
                    Staff staff = new Staff();
                    staff.setManagedByAdmin(admin);
                    staff.setEmail(email);
                    staff.setPasswordHash(passwordEncoder.encode(DEV_PASSWORD));
                    staff.setStatus("ACTIVE");
                    staff.setEmailVerifiedAt(verifiedAt);
                    staffRepository.save(staff);
                });
    }

    private void seedCustomer(
            String email,
            String fullName,
            String phone,
            String status,
            LocalDateTime verifiedAt
    ) {
        customerRepository.findByEmailIgnoreCaseAndDeletedAtIsNull(email)
                .ifPresentOrElse(existing -> {
                    if (!passwordEncoder.matches(DEV_PASSWORD, existing.getPasswordHash())) {
                        existing.setPasswordHash(passwordEncoder.encode(DEV_PASSWORD));
                        customerRepository.save(existing);
                    }
                }, () -> {
                    Customer customer = new Customer();
                    customer.setEmail(email);
                    customer.setPasswordHash(passwordEncoder.encode(DEV_PASSWORD));
                    customer.setFullName(fullName);
                    customer.setPhone(phone);
                    customer.setStatus(status);
                    customer.setEmailVerifiedAt(verifiedAt);
                    customerRepository.save(customer);
                });
    }
}
