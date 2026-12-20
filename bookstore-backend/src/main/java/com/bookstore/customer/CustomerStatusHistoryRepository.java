package com.bookstore.customer;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface CustomerStatusHistoryRepository extends JpaRepository<CustomerStatusHistory, Long> {
    List<CustomerStatusHistory> findTop10ByCustomerCustomerIdOrderByChangedAtDescIdDesc(Long customerId);
}
