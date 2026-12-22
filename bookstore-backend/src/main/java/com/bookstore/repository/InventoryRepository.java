package com.bookstore.repository;
import com.bookstore.dto.response.InventoryResponse;
import com.bookstore.entity.Inventory;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import jakarta.persistence.LockModeType;
import java.util.Optional;

import java.util.Collection;
import java.util.List;

public interface InventoryRepository extends JpaRepository<Inventory, Long> {

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select i from Inventory i where i.productId = :id")
    Optional<Inventory> findForUpdate(@Param("id") Long id);

    List<Inventory> findByProductIdIn(Collection<Long> productIds);

    @Query("""
        select new com.bookstore.dto.response.InventoryResponse(p.productId,p.name,p.status,
            i.onHandQuantity,i.reservedQuantity,i.onHandQuantity-i.reservedQuantity)
        from Inventory i join Product p on i.productId=p.productId
        where p.deletedAt is null
          and (locate(lower(:keyword),lower(p.name))>0 or cast(p.productId as string)=:keyword)
          and (:filter='ALL' or (:filter='INACTIVE' and p.status='INACTIVE')
            or (p.status='ACTIVE' and (
                (:filter='EMPTY' and i.onHandQuantity=i.reservedQuantity)
                or (:filter='LOW' and i.onHandQuantity-i.reservedQuantity between 1 and 9)
                or (:filter='STOCKED' and i.onHandQuantity-i.reservedQuantity >= 10))))
        order by p.createdAt desc,p.productId desc
        """)
    org.springframework.data.domain.Page<InventoryResponse> search(String keyword, String filter,
                                                                  org.springframework.data.domain.Pageable pageable);
}
