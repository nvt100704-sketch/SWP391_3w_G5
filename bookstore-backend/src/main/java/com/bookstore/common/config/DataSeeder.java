package com.bookstore.common.config;

import com.bookstore.category.Category;
import com.bookstore.category.CategoryRepository;
import com.bookstore.customer.Customer;
import com.bookstore.customer.CustomerRepository;
import com.bookstore.inventory.Inventory;
import com.bookstore.inventory.InventoryRepository;
import com.bookstore.product.Product;
import com.bookstore.product.ProductRepository;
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

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

@Component
@Profile("!test")
public class DataSeeder implements CommandLineRunner {

    private static final Logger log = LoggerFactory.getLogger(DataSeeder.class);
    private static final String DEV_PASSWORD = "Password123!";

    private final AdminRepository adminRepository;
    private final StaffRepository staffRepository;
    private final CustomerRepository customerRepository;
    private final CategoryRepository categoryRepository;
    private final ProductRepository productRepository;
    private final InventoryRepository inventoryRepository;
    private final PasswordEncoder passwordEncoder;

    public DataSeeder(
            AdminRepository adminRepository,
            StaffRepository staffRepository,
            CustomerRepository customerRepository,
            CategoryRepository categoryRepository,
            ProductRepository productRepository,
            InventoryRepository inventoryRepository,
            PasswordEncoder passwordEncoder
    ) {
        this.adminRepository = adminRepository;
        this.staffRepository = staffRepository;
        this.customerRepository = customerRepository;
        this.categoryRepository = categoryRepository;
        this.productRepository = productRepository;
        this.inventoryRepository = inventoryRepository;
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
        seedCatalog(admin);

        log.info("[DEV-SEEDER] Dev sample accounts & catalog verified/seeded.");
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

    private void seedCatalog(Admin admin) {
        Category vanHoc = seedCategory("Sách Văn Học", "Tiểu thuyết, truyện ngắn, văn học trong nước và thế giới");
        Category kinhTe = seedCategory("Sách Kinh Tế", "Quản trị, tài chính, khởi nghiệp và tiếp thị");
        Category kyNang = seedCategory("Sách Kỹ Năng Sống", "Phát triển bản thân, tư duy và thói quen");
        Category thieuNhi = seedCategory("Sách Thiếu Nhi", "Truyện tranh, sách giáo dục cho thiếu nhi");
        Category vanPhongPham = seedCategory("Văn Phòng Phẩm", "Bút viết, sổ tay, dụng cụ học tập");

        List<SeedProduct> items = List.of(
                new SeedProduct("Nhà Giả Kim (Tái Bản)", "BOOK", vanHoc, 79000, 35, "ACTIVE", "#015D47"),
                new SeedProduct("Đắc Nhân Tâm", "BOOK", kyNang, 86000, 42, "ACTIVE", "#FD550A"),
                new SeedProduct("Tuổi Trẻ Đáng Giá Bao Nhiêu", "BOOK", kyNang, 90000, 28, "ACTIVE", "#0F766E"),
                new SeedProduct("Cây Cam Ngọt Của Tôi", "BOOK", vanHoc, 108000, 19, "ACTIVE", "#B45309"),
                new SeedProduct("Chiến Binh Cầu Vồng", "BOOK", vanHoc, 115000, 14, "ACTIVE", "#1D4ED8"),
                new SeedProduct("Dế Mèn Phiêu Lưu Ký", "BOOK", thieuNhi, 55000, 50, "ACTIVE", "#15803D"),
                new SeedProduct("Hoàng Tử Bé (Bìa Cứng)", "BOOK", thieuNhi, 98000, 0, "OUT_OF_STOCK", "#0369A1"),
                new SeedProduct("Cha Giàu Cha Nghèo (Tập 1)", "BOOK", kinhTe, 125000, 24, "ACTIVE", "#991B1B"),
                new SeedProduct("Tư Duy Nhanh Và Chậm", "BOOK", kinhTe, 195000, 16, "ACTIVE", "#4338CA"),
                new SeedProduct("Atomic Habits — Thay Đổi Tí Hon", "BOOK", kyNang, 168000, 31, "ACTIVE", "#015D47"),
                new SeedProduct("Chiến Tranh Tiền Tệ", "BOOK", kinhTe, 142000, 12, "ACTIVE", "#7C2D12"),
                new SeedProduct("Số Đỏ — Vũ Trọng Phụng", "BOOK", vanHoc, 68000, 22, "ACTIVE", "#BE123C"),
                new SeedProduct("Bút Bi Thiên Long TL-027 (Hộp 10 Cây)", "STATIONERY", vanPhongPham, 45000, 80, "ACTIVE", "#0F766E"),
                new SeedProduct("Sổ Tay Bìa Da A5 Kẻ Ngang 200 Trang", "STATIONERY", vanPhongPham, 65000, 40, "ACTIVE", "#374151"),
                new SeedProduct("Bộ Bút Đánh Dấu Pastel 6 Màu", "STATIONERY", vanPhongPham, 38000, 55, "ACTIVE", "#D97706"),
                new SeedProduct("Doraemon — Truyện Ngắn Tập 1", "BOOK", thieuNhi, 25000, 64, "ACTIVE", "#0284C7")
        );

        for (SeedProduct item : items) {
            seedProduct(admin, item);
        }
    }

    private Category seedCategory(String name, String description) {
        return categoryRepository.findByNameIgnoreCaseAndDeletedAtIsNull(name)
                .orElseGet(() -> {
                    Category category = new Category();
                    category.setName(name);
                    category.setDescription(description);
                    category.setStatus("ACTIVE");
                    return categoryRepository.save(category);
                });
    }

    private void seedProduct(Admin admin, SeedProduct item) {
        if (productRepository.findByNameIgnoreCaseAndDeletedAtIsNull(item.name()).isPresent()) {
            return;
        }
        Product product = new Product();
        product.setManagedByAdmin(admin);
        product.setCategory(item.category());
        product.setName(item.name());
        product.setProductType(item.productType());
        product.setDescription(item.name() + " — Sản phẩm chính hãng tại BookStore.");
        product.setStatus(item.status());
        product.setSellingPrice(BigDecimal.valueOf(item.price()));
        product.setImageUrl(buildCoverSvgDataUrl(item.name(), item.colorHex()));
        Product saved = productRepository.save(product);

        Inventory inventory = new Inventory();
        inventory.setProductId(saved.getProductId());
        inventory.setOnHandQuantity(item.stock());
        inventory.setReservedQuantity(0);
        inventoryRepository.save(inventory);
    }

    private String buildCoverSvgDataUrl(String title, String bgHex) {
        String shortTitle = title.length() > 26 ? title.substring(0, 26) + "..." : title;
        String safeTitle = shortTitle.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;");
        String svg = "<svg xmlns='http://www.w3.org/2000/svg' width='300' height='400' viewBox='0 0 300 400'>"
                + "<rect width='300' height='400' rx='8' fill='" + bgHex + "'/>"
                + "<rect x='18' y='18' width='264' height='364' rx='4' fill='none' stroke='#FFFFFF' stroke-opacity='0.35' stroke-width='2'/>"
                + "<text x='150' y='175' text-anchor='middle' fill='#E0F354' font-family='sans-serif' font-size='14' font-weight='bold'>BOOKSTORE</text>"
                + "<text x='150' y='215' text-anchor='middle' fill='#FFFFFF' font-family='sans-serif' font-size='15' font-weight='bold'>" + safeTitle + "</text>"
                + "</svg>";
        return "data:image/svg+xml;utf8," + svg.replace("#", "%23").replace(" ", "%20");
    }

    private record SeedProduct(
            String name,
            String productType,
            Category category,
            long price,
            int stock,
            String status,
            String colorHex
    ) {
    }
}
