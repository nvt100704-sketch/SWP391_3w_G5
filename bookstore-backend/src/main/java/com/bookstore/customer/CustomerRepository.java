package com.bookstore.customer;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface CustomerRepository extends JpaRepository<Customer, Long> {

    boolean existsByEmailIgnoreCaseAndDeletedAtIsNull(String email);

    Optional<Customer> findByEmailIgnoreCaseAndDeletedAtIsNull(String email);
}
