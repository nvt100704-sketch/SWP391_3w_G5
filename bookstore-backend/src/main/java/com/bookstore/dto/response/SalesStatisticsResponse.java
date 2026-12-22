package com.bookstore.dto.response;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

public record SalesStatisticsResponse(
        LocalDate fromDate,
        LocalDate toDate,
        BigDecimal totalRevenue,
        long totalOrders,
        long completedOrders,
        long cancelledOrders,
        BigDecimal averageOrderValue,
        long activeProducts,
        long totalCustomers,
        List<DailyRevenueItem> dailyRevenues,
        List<TopProductItem> topProducts
) {
    public record DailyRevenueItem(
            LocalDate date,
            long orderCount,
            BigDecimal revenue
    ) {}

    public record TopProductItem(
            Long productId,
            String productName,
            long quantitySold,
            BigDecimal revenue
    ) {}
}