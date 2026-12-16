package com.bookstore.customer;

import jakarta.persistence.LockModeType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;

public interface CustomerRepository extends JpaRepository<Customer, Long>, JpaSpecificationExecutor<Customer> {

    boolean existsByEmailIgnoreCaseAndDeletedAtIsNull(String email);

    Optional<Customer> findByEmailIgnoreCaseAndDeletedAtIsNull(String email);

    @Query("""
            select c from Customer c where c.status = 'ACTIVE' and c.deletedAt is null
            and (:keyword = '' or locate(lower(:keyword), lower(c.fullName)) > 0
                or locate(lower(:keyword), lower(c.email)) > 0)
            """)
    Page<Customer> findNotificationRecipients(@Param("keyword") String keyword, Pageable pageable);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select c from Customer c where lower(c.email) = lower(:email) and c.deletedAt is null")
    Optional<Customer> findForProfileUpdate(@Param("email") String email);
}
