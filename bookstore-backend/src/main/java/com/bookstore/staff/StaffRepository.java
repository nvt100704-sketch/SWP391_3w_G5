package com.bookstore.staff;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface StaffRepository extends JpaRepository<Staff, Long> {

    Optional<Staff> findByEmailIgnoreCaseAndDeletedAtIsNull(String email);

    Optional<Staff> findFirstByDeletedAtIsNullOrderByStaffIdAsc();

    Page<Staff> findByDeletedAtIsNull(Pageable pageable);

    @EntityGraph(attributePaths = { "managedByAdmin" })
    Optional<Staff> findByStaffIdAndDeletedAtIsNull(Long staffId);
}
