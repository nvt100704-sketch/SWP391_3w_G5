package com.bookstore.service;

import com.bookstore.dto.request.CreateNotificationRequest;
import com.bookstore.dto.response.NotificationResponse.*;
import com.bookstore.entity.Customer;
import com.bookstore.entity.CustomerNotification;
import com.bookstore.entity.Staff;
import com.bookstore.exception.BusinessException;
import com.bookstore.repository.CustomerRepository;
import com.bookstore.repository.NotificationRepository;
import com.bookstore.repository.StaffRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.Set;

@Service
@Transactional(readOnly = true)
public class NotificationService {

    private static final int PAGE_SIZE = 20;
    private static final Sort NEWEST_FIRST = Sort.by(Sort.Direction.DESC, "createdAt", "notificationId");

    private final NotificationRepository notifications;
    private final CustomerRepository customers;
    private final StaffRepository staff;

    public NotificationService(NotificationRepository notifications, CustomerRepository customers, StaffRepository staff) {
        this.notifications = notifications;
        this.customers = customers;
        this.staff = staff;
    }

    public Paged<InboxItem> inbox(String email, int page) {
        Long customerId = activeCustomerId(email);
        PageRequest request = pageRequest(page, NEWEST_FIRST);
        Page<CustomerNotification> inbox = notifications.findByRecipientCustomerId(customerId, request);
        return Paged.from(inbox.map(this::toInboxItem));
    }

    private InboxItem toInboxItem(CustomerNotification item) {
        boolean read = item.getReadAt() != null;
        return new InboxItem(item.getNotificationId(), item.getTitle(), item.getMessage(), sentAt(item), read);
    }

    public UnreadCount unreadCount(String email) {
        Long customerId = activeCustomerId(email);
        long unread = notifications.countByRecipientCustomerIdAndReadAtIsNull(customerId);
        return new UnreadCount(unread);
    }

    @Transactional
    public void markRead(String email, Set<Long> ids) {
        notifications.markRead(activeCustomerId(email), ids, LocalDateTime.now());
    }

    public Paged<StaffItem> list(String email, int page) {
        activeStaff(email);
        PageRequest request = pageRequest(page, NEWEST_FIRST);
        Page<CustomerNotification> sent = notifications.findByCreatorIsNotNull(request);
        return Paged.from(sent.map(this::toStaffItem));
    }

    private StaffItem toStaffItem(CustomerNotification item) {
        Recipient customer = recipient(item.getRecipient());
        String staffEmail = item.getCreator().getEmail();
        return new StaffItem(item.getNotificationId(), item.getTitle(), item.getMessage(),
                sentAt(item), customer, staffEmail);
    }

    public Paged<Recipient> recipients(String email, String keyword, int page) {
        activeStaff(email);
        PageRequest request = pageRequest(page, Sort.by("fullName", "customerId"));
        Page<Customer> results = customers.findNotificationRecipients(keyword.strip(), request);
        return Paged.from(results.map(NotificationService::recipient));
    }

    @Transactional
    public Sent send(String email, CreateNotificationRequest request) {
        Long staffId = activeStaff(email).getStaffId();
        Set<Long> selected = request.recipientIds();
        boolean hasSelectedCustomers = selected != null && !selected.isEmpty();
        boolean bothOptions = request.allCustomers() && hasSelectedCustomers;
        boolean neitherOption = !request.allCustomers() && !hasSelectedCustomers;
        if (bothOptions || neitherOption) {
            throw new BusinessException("Vui lòng chọn từng khách hàng hoặc chọn toàn bộ khách hàng đang hoạt động.");
        }

        String title = request.title().strip();
        String message = request.message().strip();
        if (title.isEmpty() || message.isEmpty()) {
            throw new BusinessException("Vui lòng nhập tiêu đề và nội dung thông báo.");
        }

        if (request.allCustomers()) {
            return sendToAll(staffId, title, message);
        }
        return sendToSelected(staffId, title, message, selected);
    }

    private Sent sendToAll(Long staffId, String title, String message) {
        int count = notifications.insertForAllActiveCustomers(staffId, title, message, LocalDateTime.now());
        if (count == 0) {
            throw new BusinessException("Hiện chưa có khách hàng đang hoạt động.");
        }
        return new Sent(count);
    }

    private Sent sendToSelected(Long staffId, String title, String message, Set<Long> selected) {
        int count = notifications.insertForSelectedCustomers(staffId, title, message, LocalDateTime.now(), selected);
        if (count != selected.size()) {
            throw new BusinessException("Có khách hàng đã chọn không còn hoạt động. Vui lòng cập nhật danh sách người nhận.");
        }
        return new Sent(count);
    }

    @Transactional
    public void delete(String email, Long id) {
        activeStaff(email);
        if (notifications.deleteStaffNotification(id) == 0) {
            throw new BusinessException("Không tìm thấy thông báo.", HttpStatus.NOT_FOUND);
        }
    }

    private Staff activeStaff(String email) {
        Staff account = staff.findByEmailIgnoreCaseAndDeletedAtIsNull(email).orElse(null);
        if (account == null || !"ACTIVE".equals(account.getStatus())) {
            throw new BusinessException("Tài khoản nhân viên không còn hoạt động.", HttpStatus.FORBIDDEN);
        }
        return account;
    }

    private Long activeCustomerId(String email) {
        Customer customer = customers.findByEmailIgnoreCaseAndDeletedAtIsNull(email).orElse(null);
        if (customer == null || !"ACTIVE".equals(customer.getStatus())) {
            throw new BusinessException("Tài khoản khách hàng không còn hoạt động.", HttpStatus.FORBIDDEN);
        }
        return customer.getCustomerId();
    }

    private static Recipient recipient(Customer customer) {
        return new Recipient(customer.getCustomerId(), customer.getFullName(), customer.getEmail());
    }

    private static Instant sentAt(CustomerNotification notification) {
        return notification.getCreatedAt().atZone(ZoneId.systemDefault()).toInstant();
    }

    private static PageRequest pageRequest(int page, Sort sort) {
        if (page < 0 || page > Integer.MAX_VALUE / PAGE_SIZE) {
            throw new BusinessException("Số trang không hợp lệ.");
        }
        return PageRequest.of(page, PAGE_SIZE, sort);
    }
}
