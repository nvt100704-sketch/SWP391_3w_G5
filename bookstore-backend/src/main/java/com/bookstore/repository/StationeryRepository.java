package com.bookstore.repository;
import com.bookstore.entity.Stationery;

import org.springframework.data.jpa.repository.JpaRepository;

public interface StationeryRepository extends JpaRepository<Stationery, Long> {
}
