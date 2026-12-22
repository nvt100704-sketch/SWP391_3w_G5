package com.bookstore.controller;
import com.bookstore.dto.response.SalesStatisticsResponse;
import com.bookstore.service.SalesStatisticsService;

import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;

@RestController
@RequestMapping("/api/admin/statistics")
public class SalesStatisticsController {

    private final SalesStatisticsService statisticsService;

    public SalesStatisticsController(SalesStatisticsService statisticsService) {
        this.statisticsService = statisticsService;
    }

    @GetMapping("/sales")
    public ResponseEntity<SalesStatisticsResponse> getSalesStatistics(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        return ResponseEntity.ok(statisticsService.getSalesStatistics(from, to));
    }
}