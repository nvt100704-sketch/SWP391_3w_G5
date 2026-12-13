package com.bookstore.customer;

import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;

public interface CustomerRepository extends JpaRepository<Customer, Long> {

    boolean existsByEmailIgnoreCaseAndDeletedAtIsNull(String email);

    Optional<Customer> findByEmailIgnoreCaseAndDeletedAtIsNull(String email);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select c from Customer c where lower(c.email) = lower(:email) and c.deletedAt is null")
    Optional<Customer> findForProfileUpdate(@Param("email") String email);
}
