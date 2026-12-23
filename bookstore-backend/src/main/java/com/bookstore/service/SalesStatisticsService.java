package com.bookstore.service;
import com.bookstore.dto.response.SalesStatisticsResponse;

import com.bookstore.repository.OrderRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.sql.Timestamp;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;

@Service
public class SalesStatisticsService {

    private static final ZoneId VN_ZONE = ZoneId.of("Asia/Ho_Chi_Minh");
    private final OrderRepository orderRepository;

    public SalesStatisticsService(OrderRepository orderRepository) {
        this.orderRepository = orderRepository;
    }

    @Transactional(readOnly = true)
    public SalesStatisticsResponse getSalesStatistics(LocalDate fromDate, LocalDate toDate) {
        LocalDate safeTo = toDate != null ? toDate : LocalDate.now(VN_ZONE);
        LocalDate safeFrom = fromDate != null ? fromDate : safeTo.minusDays(29);
        if (safeFrom.isAfter(safeTo)) {
            LocalDate tmp = safeFrom;
            safeFrom = safeTo;
            safeTo = tmp;
        }

        LocalDateTime start = safeFrom.atStartOfDay(VN_ZONE).withZoneSameInstant(ZoneOffset.UTC).toLocalDateTime();
        LocalDateTime end = safeTo.plusDays(1).atStartOfDay(VN_ZONE).withZoneSameInstant(ZoneOffset.UTC).toLocalDateTime();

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

        Map<LocalDate, DailyAccumulator> dailyMap = new TreeMap<>();
        for (Object[] r : orderRepository.fetchDeliveredOrdersForDailyRevenue(start, end)) {
            LocalDate vnDate = toUtcInstant(r[0]).atZone(VN_ZONE).toLocalDate();
            BigDecimal amount = toBigDecimal(r[1]);
            dailyMap.computeIfAbsent(vnDate, k -> new DailyAccumulator()).add(amount);
        }
        List<SalesStatisticsResponse.DailyRevenueItem> dailyRevenues = dailyMap.entrySet().stream()
                .map(e -> new SalesStatisticsResponse.DailyRevenueItem(
                        e.getKey(),
                        e.getValue().count,
                        e.getValue().revenue))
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

    private Instant toUtcInstant(Object val) {
        if (val instanceof Instant i)
            return i;
        if (val instanceof Timestamp ts)
            return ts.toLocalDateTime().toInstant(ZoneOffset.UTC);
        if (val instanceof OffsetDateTime odt)
            return odt.toInstant();
        if (val instanceof LocalDateTime ldt)
            return ldt.toInstant(ZoneOffset.UTC);
        return Instant.parse(val.toString());
    }

    private static final class DailyAccumulator {
        long count;
        BigDecimal revenue = BigDecimal.ZERO;

        void add(BigDecimal amount) {
            count++;
            revenue = revenue.add(amount);
        }
    }
}