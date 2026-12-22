package com.bookstore.repository;
import com.bookstore.entity.SavedVoucher;
import com.bookstore.entity.SavedVoucherId;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface SavedVoucherRepository extends JpaRepository<SavedVoucher, SavedVoucherId> {

    boolean existsByIdCustomerIdAndIdVoucherId(Long customerId, Long voucherId);

    @Query("""
            SELECT sv.id.voucherId FROM SavedVoucher sv
            WHERE sv.id.customerId = :customerId
            """)
    List<Long> findSavedVoucherIdsByCustomerId(@Param("customerId") Long customerId);

    // UC-17: View Saved Vouchers
    @Query("""
            SELECT sv FROM SavedVoucher sv
            JOIN FETCH sv.voucher v
            WHERE sv.id.customerId = :customerId
              AND v.deletedAt IS NULL
            ORDER BY sv.savedAt DESC
            """)
    List<SavedVoucher> findSavedVouchersWithDetails(@Param("customerId") Long customerId);
}
