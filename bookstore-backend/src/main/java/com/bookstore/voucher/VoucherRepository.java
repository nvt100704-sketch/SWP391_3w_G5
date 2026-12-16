package com.bookstore.voucher;

import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

public interface VoucherRepository extends JpaRepository<Voucher, Long> {

    boolean existsByCodeIgnoreCase(String code);

    @EntityGraph(attributePaths = "createdBy")
    List<Voucher> findByDeletedAtIsNullOrderByVoucherIdDesc();

    @EntityGraph(attributePaths = "createdBy")
    Optional<Voucher> findByVoucherIdAndDeletedAtIsNull(Long voucherId);

    // UC-18: Apply Vouchers
    Optional<Voucher> findByCodeIgnoreCaseAndDeletedAtIsNull(String code);

    @org.springframework.data.jpa.repository.Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    @Query("select v from Voucher v where upper(v.code) = upper(:code) and v.deletedAt is null")
    Optional<Voucher> findForCheckout(@Param("code") String code);

    // UC-15: View Available Vouchers
    @Query("""
            SELECT v FROM Voucher v
            WHERE v.deletedAt IS NULL
              AND v.status = 'ACTIVE'
              AND v.startsAt <= :now
              AND v.endsAt >= :now
            ORDER BY v.endsAt ASC, v.voucherId DESC
            """)
    List<Voucher> findAvailableVouchers(@Param("now") LocalDateTime now);
}
