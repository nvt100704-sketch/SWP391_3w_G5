package com.bookstore.service;
import com.bookstore.dto.request.CreateReceiptRequest;
import com.bookstore.dto.request.ReviewReceiptRequest;
import com.bookstore.dto.response.InventoryResponse;
import com.bookstore.dto.response.MovementResponse;
import com.bookstore.dto.response.ReceiptResponse;
import com.bookstore.entity.Inventory;
import com.bookstore.entity.InventoryMovement;
import com.bookstore.entity.InventoryReceipt;
import com.bookstore.entity.InventoryReceiptItem;
import com.bookstore.repository.InventoryMovementRepository;
import com.bookstore.repository.InventoryReceiptRepository;
import com.bookstore.repository.InventoryRepository;

import com.bookstore.repository.ProductRepository;
import com.bookstore.exception.BusinessException;
import com.bookstore.util.PublicRecordCode;
import com.bookstore.entity.Admin;
import com.bookstore.repository.AdminRepository;
import com.bookstore.entity.Staff;
import com.bookstore.repository.StaffRepository;
import org.springframework.http.HttpStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import com.bookstore.entity.OrderItem;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.*;
import static com.bookstore.entity.InventoryReceipt.Status.*;
import static com.bookstore.entity.InventoryMovement.Type.*;

@Service
public class InventoryService {
    private final InventoryMovementRepository movements;
    private final ProductRepository products;
    private final InventoryRepository inventory;
    private final InventoryReceiptRepository receipts;
    private final StaffRepository staffRepository;
    private final AdminRepository adminRepository;

    public InventoryService(ProductRepository products, InventoryRepository inventory, InventoryReceiptRepository receipts,
                            StaffRepository staffRepository, AdminRepository adminRepository, InventoryMovementRepository movements) {
        this.movements = movements;
        this.products = products;
        this.inventory = inventory;
        this.receipts = receipts;
        this.staffRepository = staffRepository;
        this.adminRepository = adminRepository;
    }

    @Transactional(readOnly = true)
    public Page<InventoryResponse> list(String keyword, String filter, int page) {
        return inventory.search(keyword.strip(), filter, PageRequest.of(Math.max(0, page), 12));
    }

    private Admin activeAdmin(String email) {
        return adminRepository.findByEmailIgnoreCaseAndDeletedAtIsNull(email)
                .filter(a -> "ACTIVE".equals(a.getStatus())).orElseThrow(this::forbidden);
    }

    private Staff activeStaff(String email) {
        return staffRepository.findByEmailIgnoreCaseAndDeletedAtIsNull(email)
                .filter(a -> "ACTIVE".equals(a.getStatus())).orElseThrow(this::forbidden);
    }

    private BusinessException forbidden() {
        return new BusinessException("Bạn không có quyền thực hiện thao tác này.", HttpStatus.FORBIDDEN);
    }

    private BusinessException missing() {
        return new BusinessException("Không tìm thấy phiếu nhập.", HttpStatus.NOT_FOUND);
    }

    private void requirePending(InventoryReceipt receipt) {
        if (receipt.status != PENDING) throw new BusinessException("Phiếu đã được xử lý.", HttpStatus.CONFLICT);
    }

    @Transactional
    public Long create(CreateReceiptRequest request, String email, boolean admin) {
        var receipt = new InventoryReceipt();
        if (admin) receipt.admin = activeAdmin(email);
        else receipt.staff = activeStaff(email);
        receipt.note = request.note();
        var ids = new HashSet<Long>();
        for (var line : request.items()) {
            if (!ids.add(line.productId())) throw new BusinessException("Sản phẩm bị trùng trong phiếu.");
            var item = new InventoryReceiptItem();
            item.receipt = receipt;
            item.product = products.findByProductIdAndDeletedAtIsNull(line.productId())
                    .orElseThrow(() -> new BusinessException("Không tìm thấy sản phẩm."));
            item.deliveredQuantity = line.deliveredQuantity().intValueExact();
            item.unitCost = line.unitCost();
            receipt.items.add(item);
        }
        return receipts.save(receipt).id;
    }

    @Transactional(readOnly = true)
    public Page<ReceiptResponse> receipts(String keyword, InventoryReceipt.Status status, int page, String email, boolean admin) {
        Long staffId = admin ? null : activeStaff(email).getStaffId();
        return receipts.search(staffId, keyword.strip(), status, PageRequest.of(Math.max(0, page), 12))
                .map(r -> ReceiptResponse.from(r, email, admin, false));
    }

    @Transactional(readOnly = true)
    public ReceiptResponse detail(Long id, String email, boolean admin) {
        var receipt = admin ? receipts.findById(id) : receipts.findByIdAndStaffStaffId(id, activeStaff(email).getStaffId());
        return ReceiptResponse.from(receipt.orElseThrow(this::missing), email, admin, true);
    }

    @Transactional
    public void cancel(Long id, String email, boolean admin) {
        var r = receipts.findForUpdate(id).orElseThrow(this::missing);
        boolean owner = admin ? r.admin != null && r.admin.getAdminId().equals(activeAdmin(email).getAdminId())
                : r.staff != null && r.staff.getStaffId().equals(activeStaff(email).getStaffId());
        if (!owner) throw forbidden();
        requirePending(r);
        r.status = CANCELLED;
    }

    @Transactional
    public void review(Long id, ReviewReceiptRequest request, String email) {
        var r = receipts.findForUpdate(id).orElseThrow(this::missing);
        requirePending(r);
        r.reviewer = activeAdmin(email);
        Map<Long, ReviewReceiptRequest.Line> decisions = new HashMap<>();
        for (var decision : request.items()) {
            if (decisions.put(decision.productId(), decision) != null)
                throw new BusinessException("Sản phẩm kiểm nhận bị trùng.");
        }
        if (decisions.size() != r.items.size()) throw new BusinessException("Cần kiểm nhận đủ các dòng.");
        long accepted = 0, delivered = 0;
        for (var item : r.items.stream().sorted(Comparator.comparing(i -> i.product.getProductId())).toList()) {
            Long productId = item.product.getProductId();
            var decision = decisions.get(productId);
            if (decision == null) throw new BusinessException("Sản phẩm không khớp với phiếu.");
            int quantity = decision.acceptedQuantity().intValueExact();
            if (quantity > item.deliveredQuantity) throw new BusinessException("Số lượng nhận vượt số lượng giao.");
            if (quantity < item.deliveredQuantity) {
                if (decision.rejectionReason() == null || decision.rejectionReason().isBlank())
                    throw new BusinessException("Vui lòng ghi lý do trả hàng.");
                item.rejectionReason = decision.rejectionReason().strip();
            }
            item.acceptedQuantity = quantity;
            delivered += item.deliveredQuantity;
            accepted += quantity;
            if (quantity > 0) {
                if (item.product.getDeletedAt() != null) throw new BusinessException("Sản phẩm đã bị xóa.");
                var stock = lockStock(productId);
                if (quantity > Integer.MAX_VALUE - stock.getOnHandQuantity())
                    throw new BusinessException("Số lượng tồn kho vượt giới hạn.");
                stock.setOnHandQuantity(stock.getOnHandQuantity() + quantity);
                movements.save(new InventoryMovement(stock, IMPORT, quantity, 0, item, null));
            }
        }
        r.status = accepted == 0 ? REJECTED : accepted == delivered ? APPROVED : PARTIALLY_APPROVED;
        r.reviewedAt = LocalDateTime.now();
        if (accepted > 0) r.receivedAt = r.reviewedAt;
    }

    private Inventory lockStock(Long productId) {
        return inventory.findForUpdate(productId).orElseThrow(() ->
                new BusinessException("Sản phẩm chưa có dữ liệu tồn kho.", HttpStatus.CONFLICT));
    }

    @Transactional(readOnly = true)
    public Page<MovementResponse> history(String keyword, InventoryMovement.Type type, Long receiptId,
            Long orderId, String orderCode, java.time.LocalDate start, java.time.LocalDate end, int page, String email, boolean admin) {
        if (admin) activeAdmin(email);
        else {
            activeStaff(email);
            if (receiptId != null || orderId != null || (orderCode != null && !orderCode.isBlank())) throw forbidden();
        }
        if (orderCode != null && !orderCode.isBlank()) {
            if (orderId != null) throw new BusinessException("Chỉ sử dụng một mã đơn hàng để lọc.");
            orderId = PublicRecordCode.orderId(orderCode.strip());
            if (orderId == null) throw new BusinessException("Mã đơn hàng không hợp lệ.");
        }
        if (end.isBefore(start)) throw new BusinessException("Ngày kết thúc phải từ ngày bắt đầu trở đi.");
        return movements.history(admin, keyword.strip(), type, receiptId, orderId, start.atStartOfDay(),
                end.plusDays(1).atStartOfDay(), PageRequest.of(Math.max(0, page), 12))
                .map(MovementResponse::from);
    }

    @Transactional
    public void reserve(Long productId, int quantity, OrderItem line) {
        Inventory stock = lockStock(productId);
        if (quantity <= 0 || quantity > stock.getAvailableQuantity())
            throw new BusinessException("Sản phẩm không đủ tồn kho.", HttpStatus.CONFLICT);
        stock.setReservedQuantity(stock.getReservedQuantity() + quantity);
        movements.save(new InventoryMovement(stock, RESERVE, 0, quantity, null, line));
    }

    @Transactional
    public void settleReservation(Long productId, int quantity, OrderItem line, boolean ship) {
        Inventory stock = lockStock(productId);
        if (quantity <= 0 || stock.getReservedQuantity() < quantity || stock.getOnHandQuantity() < quantity)
            throw new BusinessException("Dữ liệu tồn kho của đơn hàng không nhất quán.", HttpStatus.CONFLICT);
        stock.setReservedQuantity(stock.getReservedQuantity() - quantity);
        if (ship) stock.setOnHandQuantity(stock.getOnHandQuantity() - quantity);
        movements.save(new InventoryMovement(stock, ship ? EXPORT : RELEASE, ship ? -quantity : 0, -quantity, null, line));
    }
}
