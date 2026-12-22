package com.bookstore.service;
import com.bookstore.dto.response.SalesStatisticsResponse;

import com.bookstore.repository.OrderRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.sql.Date;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.List;

@Service
public class SalesStatisticsService {

    private final OrderRepository orderRepository;

    public SalesStatisticsService(OrderRepository orderRepository) {
        this.orderRepository = orderRepository;
    }

    @Transactional(readOnly = true)
    public SalesStatisticsResponse getSalesStatistics(LocalDate fromDate, LocalDate toDate) {
        LocalDate safeTo = toDate != null ? toDate : LocalDate.now();
        LocalDate safeFrom = fromDate != null ? fromDate : safeTo.minusDays(29);
        if (safeFrom.isAfter(safeTo)) {
            LocalDate tmp = safeFrom;
            safeFrom = safeTo;
            safeTo = tmp;
        }

        ZoneId localZone = ZoneId.systemDefault();
        LocalDateTime start = safeFrom.atStartOfDay(localZone).withZoneSameInstant(ZoneOffset.UTC).toLocalDateTime();
        LocalDateTime end = safeTo.plusDays(1).atStartOfDay(localZone).withZoneSameInstant(ZoneOffset.UTC).toLocalDateTime();

        Object[] summary = orderRepository.fetchSalesSummary(start, end);
        // Handle Hibernate wrapping single-row native query result
        Object[] row = (summary.length == 1 && summary[0] instanceof Object[]) ? (Object[]) summary[0] : summary;

        BigDecimal totalRevenue = toBigDecimal(row[0]);
        long totalOrders = toLong(row[1]);
        long completedOrders = toLong(row[2]);
        long cancelledOrders = toLong(row[3]);

        BigDecimal averageOrderValue = completedOrders > 0
                ? totalRevenue.divide(BigDecimal.valueOf(completedOrders), 0, RoundingMode.HALF_UP)
                : BigDecimal.ZERO;

        List<SalesStatisticsResponse.DailyRevenueItem> dailyRevenues = orderRepository
                .fetchDailyRevenues(start, end)
                .stream()
                .map(r -> new SalesStatisticsResponse.DailyRevenueItem(
                        toLocalDate(r[0]),
                        toLong(r[1]),
                        toBigDecimal(r[2])))
                .toList();

        List<SalesStatisticsResponse.TopProductItem> topProducts = orderRepository
                .fetchTopProducts(start, end)
                .stream()
                .map(r -> new SalesStatisticsResponse.TopProductItem(
                        toLong(r[0]),
                        String.valueOf(r[1]),
                        toLong(r[2]),
                        toBigDecimal(r[3])))
                .toList();

        long activeProducts = orderRepository.countActiveProducts();
        long totalCustomers = orderRepository.countTotalCustomers();

        return new SalesStatisticsResponse(
                safeFrom,
                safeTo,
                totalRevenue,
                totalOrders,
                completedOrders,
                cancelledOrders,
                averageOrderValue,
                activeProducts,
                totalCustomers,
                dailyRevenues,
                topProducts);
    }

    private BigDecimal toBigDecimal(Object val) {
        if (val == null)
            return BigDecimal.ZERO;
        if (val instanceof BigDecimal bd)
            return bd;
        return new BigDecimal(val.toString());
    }

    private long toLong(Object val) {
        if (val == null)
            return 0L;
        if (val instanceof Number n)
            return n.longValue();
        return Long.parseLong(val.toString());
    }

    private LocalDate toLocalDate(Object val) {
        if (val instanceof LocalDate ld)
            return ld;
        if (val instanceof Date d)
            return d.toLocalDate();
        return LocalDate.parse(val.toString());
    }
}