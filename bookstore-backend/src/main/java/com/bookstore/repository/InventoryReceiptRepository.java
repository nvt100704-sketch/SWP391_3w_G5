package com.bookstore.repository;
import com.bookstore.entity.InventoryReceipt;

import jakarta.persistence.LockModeType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import java.util.Optional;

public interface InventoryReceiptRepository extends JpaRepository<InventoryReceipt, Long> {
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select r from InventoryReceipt r where r.id=:id")
    Optional<InventoryReceipt> findForUpdate(Long id);

    Optional<InventoryReceipt> findByIdAndStaffStaffId(Long id, Long staffId);

    @Query("""
        select r from InventoryReceipt r
        where (:staffId is null or r.staff.staffId = :staffId)
          and (:status is null or r.status=:status)
          and (:keyword='' or cast(r.id as string)=:keyword
               or lower(:keyword)=concat('pn',cast(r.id as string))
               or locate(lower(:keyword),lower(r.note))>0)
        order by r.id desc
        """)
    Page<InventoryReceipt> search(Long staffId, String keyword, InventoryReceipt.Status status, Pageable pageable);
}
