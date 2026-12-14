package com.bookstore.voucher;

import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface VoucherRepository extends JpaRepository<Voucher, Long> {

        boolean existsByCodeIgnoreCase(String code);

    @EntityGraph(attributePaths = "createdBy")
    List<Voucher> findByDeletedAtIsNullOrderByVoucherIdDesc();

    @EntityGraph(attributePaths = "createdBy")
    Optional<Voucher> findByVoucherIdAndDeletedAtIsNull(Long voucherId);
}
