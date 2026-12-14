package com.bookstore.inventory;

import com.bookstore.product.ProductRepository;
import com.bookstore.common.exception.BusinessException;
import com.bookstore.staff.Admin;
import com.bookstore.staff.AdminRepository;
import com.bookstore.staff.Staff;
import com.bookstore.staff.StaffRepository;
import org.springframework.http.HttpStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
public class InventoryService {
    private final ProductRepository products;
    private final InventoryRepository inventory;
    private final InventoryReceiptRepository receipts;
    private final StaffRepository staffRepository;
    private final AdminRepository adminRepository;

    public InventoryService(ProductRepository products, InventoryRepository inventory, InventoryReceiptRepository receipts, StaffRepository staffRepository, AdminRepository adminRepository) {
        this.products = products;
        this.inventory = inventory;
        this.receipts = receipts;
        this.staffRepository = staffRepository;
        this.adminRepository = adminRepository;
    }

    @Transactional(readOnly = true)
    public Page<InventoryResponse> list(String keyword, int page) {
        var productPage = products.searchManagedProducts(keyword.strip(), "", PageRequest.of(Math.max(0, page), 12, Sort.by(Sort.Direction.DESC, "createdAt", "productId")));
        var ids = productPage.getContent().stream().map(p -> p.getProductId()).toList();
        Map<Long, Inventory> stocks = inventory.findByProductIdIn(ids).stream().collect(Collectors.toMap(Inventory::getProductId, Function.identity()));
        return productPage.map(product -> {
            Inventory stock = stocks.get(product.getProductId());
            return new InventoryResponse(product.getProductId(), product.getName(), product.getStatus(),
                    stock == null ? 0 : stock.getOnHandQuantity(), stock == null ? 0 : stock.getReservedQuantity(),
                    stock == null ? 0 : stock.getAvailableQuantity());
        });
    }
    @Transactional
    public void importStock(Long productId, ImportStockRequest request, String email, boolean isAdmin) {
        products.findForUpdate(productId).orElseThrow(() -> new BusinessException("Không tìm thấy sản phẩm", HttpStatus.NOT_FOUND));
        Inventory stock = inventory.findForUpdate(productId).orElseThrow(() -> new BusinessException("Sản phẩm chưa có dữ liệu tồn kho", HttpStatus.CONFLICT));
        Staff staff = null;
        Admin admin = null;
        if (isAdmin) {
            admin = adminRepository.findByEmailIgnoreCaseAndDeletedAtIsNull(email)
                    .filter(a -> "ACTIVE".equals(a.getStatus()))
                    .orElseThrow(() -> new BusinessException("Tài khoản không hoạt động", HttpStatus.FORBIDDEN));
        } else {
            staff = staffRepository.findByEmailIgnoreCaseAndDeletedAtIsNull(email)
                    .filter(a -> "ACTIVE".equals(a.getStatus()))
                    .orElseThrow(() -> new BusinessException("Tài khoản không hoạt động", HttpStatus.FORBIDDEN));
        }
        long total = (long) stock.getOnHandQuantity() + request.quantity().intValueExact();
        if (total > Integer.MAX_VALUE) throw new BusinessException("Số lượng tồn kho vượt giới hạn");
        stock.setOnHandQuantity((int) total);
        String note = request.note() == null || request.note().isBlank() ? null : request.note().strip();
        receipts.save(new InventoryReceipt(stock, staff, admin, request.quantity().intValueExact(), note));
    }

}
