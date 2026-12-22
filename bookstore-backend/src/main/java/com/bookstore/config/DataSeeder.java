package com.bookstore.config;

import com.bookstore.entity.Category;
import com.bookstore.repository.CategoryRepository;
import com.bookstore.entity.Customer;
import com.bookstore.repository.CustomerRepository;
import com.bookstore.entity.Inventory;
import com.bookstore.entity.InventoryMovement;
import com.bookstore.repository.InventoryMovementRepository;
import com.bookstore.repository.InventoryRepository;
import com.bookstore.entity.Book;
import com.bookstore.repository.BookRepository;
import com.bookstore.entity.Product;
import com.bookstore.repository.ProductRepository;
import com.bookstore.entity.Stationery;
import com.bookstore.repository.StationeryRepository;
import com.bookstore.entity.Admin;
import com.bookstore.repository.AdminRepository;
import com.bookstore.entity.Staff;
import com.bookstore.repository.StaffRepository;
import com.bookstore.entity.Voucher;
import com.bookstore.repository.VoucherRepository;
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
    private final InventoryMovementRepository movements;
    private final InventoryRepository inventoryRepository;
    private final BookRepository bookRepository;
    private final StationeryRepository stationeryRepository;
    private final VoucherRepository voucherRepository;
    private final PasswordEncoder passwordEncoder;

    public DataSeeder(
            AdminRepository adminRepository,
            StaffRepository staffRepository,
            CustomerRepository customerRepository,
            CategoryRepository categoryRepository,
            ProductRepository productRepository,
            InventoryMovementRepository movements,
            InventoryRepository inventoryRepository,
            BookRepository bookRepository,
            StationeryRepository stationeryRepository,
            VoucherRepository voucherRepository,
            PasswordEncoder passwordEncoder) {
        this.adminRepository = adminRepository;
        this.staffRepository = staffRepository;
        this.customerRepository = customerRepository;
        this.categoryRepository = categoryRepository;
        this.productRepository = productRepository;
        this.movements = movements;
        this.inventoryRepository = inventoryRepository;
        this.bookRepository = bookRepository;
        this.stationeryRepository = stationeryRepository;
        this.voucherRepository = voucherRepository;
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
        if (productRepository.count() == 0) {
            seedCatalog(admin);
            log.info("[DEV-SEEDER] Empty catalog initialized with samples.");
        }
        seedVouchers(admin, now);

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
            LocalDateTime verifiedAt) {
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
                new SeedProduct("Nhà Giả Kim (Tái Bản)", "BOOK", vanHoc, 79000, 35, "ACTIVE", "#015D47",
                        "Paulo Coelho", "NXB Hội Nhà Văn", null,
                        "Tiểu thuyết kinh điển kể về hành trình theo đuổi vận mệnh của chàng chăn cừu Santiago từ Tây Ban Nha đến sa mạc Sahara.\n\nTác phẩm truyền cảm hứng mạnh mẽ về ước mơ, niềm tin và lắng nghe tiếng gọi trái tim."),
                new SeedProduct("Đắc Nhân Tâm", "BOOK", kyNang, 86000, 42, "ACTIVE", "#FD550A",
                        "Dale Carnegie", "NXB Tổng Hợp TP.HCM", null,
                        "Cuốn sách nghệ thuật giao tiếp và ứng xử bán chạy nhất mọi thời đại, giúp xây dựng mối quan hệ bền vững trong công việc và cuộc sống.\n\nNội dung thực tiễn, dễ áp dụng cho mọi lứa tuổi."),
                new SeedProduct("Tuổi Trẻ Đáng Giá Bao Nhiêu", "BOOK", kyNang, 90000, 28, "ACTIVE", "#0F766E",
                        "Rosie Nguyễn", "NXB Hội Nhà Văn", null,
                        "Cuốn sách đồng hành cùng người trẻ Việt Nam trên hành trình học tập, trải nghiệm và khám phá năng lực bản thân."),
                new SeedProduct("Cây Cam Ngọt Của Tôi", "BOOK", vanHoc, 108000, 19, "ACTIVE", "#B45309",
                        "José Mauro de Vasconcelos", "NXB Hội Nhà Văn", null,
                        "Câu chuyện cảm động về cậu bé Zezé thông minh, tinh nghịch nhưng giàu tình cảm tại Brazil."),
                new SeedProduct("Chiến Binh Cầu Vồng", "BOOK", vanHoc, 115000, 14, "ACTIVE", "#1D4ED8",
                        "Andrea Hirata", "NXB Hội Nhà Văn", null,
                        "Tác phẩm truyền cảm hứng về nghị lực vượt khó của mười đứa trẻ nghèo trên hòn đảo Belitong."),
                new SeedProduct("Dế Mèn Phiêu Lưu Ký", "BOOK", thieuNhi, 55000, 50, "ACTIVE", "#15803D",
                        "Tô Hoài", "NXB Kim Đồng", null,
                        "Tác phẩm văn học thiếu nhi kinh điển của Việt Nam về chuyến phiêu lưu trưởng thành của chú Dế Mèn."),
                new SeedProduct("Hoàng Tử Bé (Bìa Cứng)", "BOOK", thieuNhi, 98000, 0, "ACTIVE", "#0369A1",
                        "Antoine de Saint-Exupéry", "NXB Kim Đồng", null,
                        "Kiệt tác văn học thế giới dành cho thiếu nhi và người lớn về tình bạn, tình yêu và ý nghĩa cuộc sống."),
                new SeedProduct("Cha Giàu Cha Nghèo (Tập 1)", "BOOK", kinhTe, 125000, 24, "ACTIVE", "#991B1B",
                        "Robert T. Kiyosaki", "NXB Trẻ", null,
                        "Cuốn sách tài chính cá nhân kinh điển thay đổi tư duy về tiền bạc, đầu tư và tự do tài chính."),
                new SeedProduct("Tư Duy Nhanh Và Chậm", "BOOK", kinhTe, 195000, 16, "ACTIVE", "#4338CA",
                        "Daniel Kahneman", "NXB Thế Giới", null,
                        "Công trình nghiên cứu sâu sắc về hai hệ thống tư duy chi phối quyết định của con người trong kinh tế và đời sống."),
                new SeedProduct("Atomic Habits — Thay Đổi Tí Hon", "BOOK", kyNang, 168000, 31, "ACTIVE", "#015D47",
                        "James Clear", "NXB Thế Giới", null,
                        "Phương pháp khoa học xây dựng thói quen tốt và loại bỏ thói quen xấu thông qua những thay đổi nhỏ mỗi ngày."),
                new SeedProduct("Chiến Tranh Tiền Tệ", "BOOK", kinhTe, 142000, 12, "ACTIVE", "#7C2D12",
                        "Song Hongbing", "NXB Lao Động", null,
                        "Góc nhìn lịch sử về sự vận hành của hệ thống tài chính ngân hàng toàn cầu và các cuộc khủng hoảng tiền tệ."),
                new SeedProduct("Số Đỏ — Vũ Trọng Phụng", "BOOK", vanHoc, 68000, 22, "ACTIVE", "#BE123C",
                        "Vũ Trọng Phụng", "NXB Văn Học", null,
                        "Tác phẩm trào phúng xuất sắc của văn học hiện thực phê phán Việt Nam với nhân vật Xuân Tóc Đỏ."),
                new SeedProduct("Bút Bi Thiên Long TL-027 (Hộp 10 Cây)", "STATIONERY", vanPhongPham, 45000, 80,
                        "ACTIVE", "#0F766E",
                        null, null, "Thiên Long",
                        "Bút bi mực xanh nét 0.5mm viết êm, mực ra đều, phù hợp cho học sinh, sinh viên và văn phòng."),
                new SeedProduct("Sổ Tay Bìa Da A5 Kẻ Ngang 200 Trang", "STATIONERY", vanPhongPham, 65000, 40, "ACTIVE",
                        "#374151",
                        null, null, "Hồng Hà",
                        "Sổ tay bìa da PU chống thấm nhẹ, giấy kem chống lóa 100gsm dày dặn không lem mực."),
                new SeedProduct("Bộ Bút Đánh Dấu Pastel 6 Màu", "STATIONERY", vanPhongPham, 38000, 55, "ACTIVE",
                        "#D97706",
                        null, null, "Deli",
                        "Bộ 6 bút dạ quang màu pastel dịu mắt, đầu vát tiện lợi cho ghi chú và học tập."),
                new SeedProduct("Doraemon — Truyện Ngắn Tập 1", "BOOK", thieuNhi, 25000, 64, "ACTIVE", "#0284C7",
                        "Fujiko F. Fujio", "NXB Kim Đồng", null,
                        "Bộ truyện tranh gắn liền với tuổi thơ của nhiều thế hệ bạn đọc Việt Nam."));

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
        Product saved = productRepository.findByNameIgnoreCaseAndDeletedAtIsNull(item.name())
                .map(existing -> {
                    if (existing.getDescription() == null || existing.getDescription().length() < 60) {
                        existing.setDescription(item.description());
                        return productRepository.save(existing);
                    }
                    return existing;
                })
                .orElseGet(() -> {
                    Product product = new Product();
                    product.setManagedByAdmin(admin);
                    product.setCategory(item.category());
                    product.setName(item.name());
                    product.setProductType(item.productType());
                    product.setDescription(item.description());
                    product.setStatus(item.status());
                    product.setSellingPrice(BigDecimal.valueOf(item.price()));
                    product.setImageUrl(buildCoverSvgDataUrl(item.name(), item.colorHex()));
                    Product created = productRepository.save(product);

                    Inventory inventory = new Inventory();
                    inventory.setProductId(created.getProductId());
                    inventory.setOnHandQuantity(item.stock());
                    inventory.setReservedQuantity(0);
                    inventoryRepository.save(inventory);
                    movements.save(new InventoryMovement(inventory, InventoryMovement.Type.OPENING, 0, 0, null, null));
                    return created;
                });

        if ("BOOK".equals(item.productType()) && !bookRepository.existsById(saved.getProductId())) {
            Book book = new Book();
            book.setProductId(saved.getProductId());
            book.setAuthorName(item.authorName());
            book.setPublisherName(item.publisherName());
            bookRepository.save(book);
        } else if ("STATIONERY".equals(item.productType()) && !stationeryRepository.existsById(saved.getProductId())) {
            Stationery stationery = new Stationery();
            stationery.setProductId(saved.getProductId());
            stationery.setBrandName(item.brandName());
            stationeryRepository.save(stationery);
        }
    }

    private String buildCoverSvgDataUrl(String title, String bgHex) {
        String shortTitle = title.length() > 26 ? title.substring(0, 26) + "..." : title;
        String safeTitle = shortTitle.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;");
        String svg = "<svg xmlns='http://www.w3.org/2000/svg' width='300' height='400' viewBox='0 0 300 400'>"
                + "<rect width='300' height='400' rx='8' fill='" + bgHex + "'/>"
                + "<rect x='18' y='18' width='264' height='364' rx='4' fill='none' stroke='#FFFFFF' stroke-opacity='0.35' stroke-width='2'/>"
                + "<text x='150' y='175' text-anchor='middle' fill='#E0F354' font-family='sans-serif' font-size='14' font-weight='bold'>BOOKSTORE</text>"
                + "<text x='150' y='215' text-anchor='middle' fill='#FFFFFF' font-family='sans-serif' font-size='15' font-weight='bold'>"
                + safeTitle + "</text>"
                + "</svg>";
        return "data:image/svg+xml;utf8," + svg.replace("#", "%23").replace(" ", "%20");
    }

    private void seedVouchers(Admin admin, LocalDateTime now) {
        seedVoucher(
                admin,
                "GIAM10K",
                "Giảm 10.000₫ cho đơn từ 50.000₫",
                "FIXED_AMOUNT",
                BigDecimal.valueOf(10000),
                BigDecimal.valueOf(50000),
                null,
                200,
                3,
                now.minusDays(1),
                now.plusDays(60)
        );
        seedVoucher(
                admin,
                "BOOK15",
                "Giảm 15% tối đa 30.000₫ cho đơn từ 100.000₫",
                "PERCENTAGE",
                BigDecimal.valueOf(15),
                BigDecimal.valueOf(100000),
                BigDecimal.valueOf(30000),
                100,
                2,
                now.minusDays(1),
                now.plusDays(45)
        );
        seedVoucher(
                admin,
                "WELCOME20K",
                "Ưu đãi thành viên giảm 20.000₫ đơn từ 150.000₫",
                "FIXED_AMOUNT",
                BigDecimal.valueOf(20000),
                BigDecimal.valueOf(150000),
                null,
                150,
                1,
                now.minusDays(1),
                now.plusDays(90)
        );
    }

    private void seedVoucher(
            Admin admin,
            String code,
            String name,
            String discountType,
            BigDecimal discountValue,
            BigDecimal minOrderValue,
            BigDecimal maxDiscount,
            int usageLimit,
            int usageLimitPerCustomer,
            LocalDateTime startsAt,
            LocalDateTime endsAt
    ) {
        if (voucherRepository.existsByCodeIgnoreCase(code)) {
            return;
        }
        Voucher voucher = new Voucher();
        voucher.setCode(code);
        voucher.setName(name);
        voucher.setDiscountType(discountType);
        voucher.setDiscountValue(discountValue);
        voucher.setMinOrderValue(minOrderValue);
        voucher.setMaxDiscount(maxDiscount);
        voucher.setUsageLimit(usageLimit);
        voucher.setUsageLimitPerCustomer(usageLimitPerCustomer);
        voucher.setStartsAt(startsAt);
        voucher.setEndsAt(endsAt);
        voucher.setStatus("ACTIVE");
        voucher.setCreatedBy(admin);
        voucherRepository.save(voucher);
    }

    private record SeedProduct(
            String name,
            String productType,
            Category category,
            long price,
            int stock,
            String status,
            String colorHex,
            String authorName,
            String publisherName,
            String brandName,
            String description) {
    }
}
