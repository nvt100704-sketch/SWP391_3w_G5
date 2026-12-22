package com.bookstore.repository;
import com.bookstore.entity.Staff;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;

public interface StaffRepository extends JpaRepository<Staff, Long> {

    Optional<Staff> findByEmailIgnoreCaseAndDeletedAtIsNull(String email);

    Optional<Staff> findFirstByDeletedAtIsNullOrderByStaffIdAsc();

    Page<Staff> findByDeletedAtIsNull(Pageable pageable);

    @Query("""
            select s from Staff s
            where s.deletedAt is null
              and (:keyword = '' or lower(s.email) like lower(concat('%', :keyword, '%'))
                   or cast(s.staffId as string) like concat('%', :keyword, '%'))
              and (:status = '' or s.status = :status)
            """)
    Page<Staff> searchStaffAccounts(
            @Param("keyword") String keyword,
            @Param("status") String status,
            Pageable pageable);

    @EntityGraph(attributePaths = { "managedByAdmin" })
    Optional<Staff> findByStaffIdAndDeletedAtIsNull(Long staffId);

    boolean existsByEmailIgnoreCase(String email);
}