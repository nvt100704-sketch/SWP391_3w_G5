package com.bookstore.service;

import com.bookstore.dto.response.SalesStatisticsResponse;
import com.bookstore.dto.response.SalesStatisticsResponse.DailyRevenueItem;
import com.bookstore.dto.response.SalesStatisticsResponse.TopProductItem;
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
import java.util.ArrayList;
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
        LocalDate safeTo = (toDate != null) ? toDate : LocalDate.now(VN_ZONE);
        LocalDate safeFrom = (fromDate != null) ? fromDate : safeTo.minusDays(29);

        if (safeFrom.isAfter(safeTo)) {
            LocalDate temp = safeFrom;
            safeFrom = safeTo;
            safeTo = temp;
        }

        LocalDateTime start = toUtcStartOfDay(safeFrom);
        LocalDateTime end = toUtcStartOfDay(safeTo.plusDays(1));

        Object[] summary = orderRepository.fetchSalesSummary(start, end);
        Object[] row = (summary.length == 1 && summary[0] instanceof Object[])
                ? (Object[]) summary[0]
                : summary;

        BigDecimal totalRevenue = toBigDecimal(row[0]);
        long totalOrders = toLong(row[1]);
        long completedOrders = toLong(row[2]);
        long cancelledOrders = toLong(row[3]);

        BigDecimal averageOrderValue = completedOrders > 0
                ? totalRevenue.divide(BigDecimal.valueOf(completedOrders), 0, RoundingMode.HALF_UP)
                : BigDecimal.ZERO;

        List<DailyRevenueItem> dailyRevenues = buildDailyRevenues(start, end);
        List<TopProductItem> topProducts = buildTopProducts(start, end);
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
                topProducts
        );
    }

    private List<DailyRevenueItem> buildDailyRevenues(LocalDateTime start, LocalDateTime end) {
        Map<LocalDate, DailyTotal> dailyMap = new TreeMap<>();

        for (Object[] row : orderRepository.fetchDeliveredOrdersForDailyRevenue(start, end)) {
            LocalDate vnDate = toUtcInstant(row[0]).atZone(VN_ZONE).toLocalDate();
            BigDecimal amount = toBigDecimal(row[1]);

            DailyTotal total = dailyMap.get(vnDate);
            if (total == null) {
                total = new DailyTotal();
                dailyMap.put(vnDate, total);
            }
            total.count++;
            total.revenue = total.revenue.add(amount);
        }

        List<DailyRevenueItem> result = new ArrayList<>();
        for (Map.Entry<LocalDate, DailyTotal> entry : dailyMap.entrySet()) {
            DailyTotal total = entry.getValue();
            result.add(new DailyRevenueItem(entry.getKey(), total.count, total.revenue));
        }
        return result;
    }

    private List<TopProductItem> buildTopProducts(LocalDateTime start, LocalDateTime end) {
        List<TopProductItem> result = new ArrayList<>();
        for (Object[] row : orderRepository.fetchTopProducts(start, end)) {
            result.add(new TopProductItem(
                    toLong(row[0]),
                    String.valueOf(row[1]),
                    toLong(row[2]),
                    toBigDecimal(row[3])
            ));
        }
        return result;
    }

    private LocalDateTime toUtcStartOfDay(LocalDate vnDate) {
        return vnDate.atStartOfDay(VN_ZONE).withZoneSameInstant(ZoneOffset.UTC).toLocalDateTime();
    }

    private BigDecimal toBigDecimal(Object val) {
        if (val == null) return BigDecimal.ZERO;
        if (val instanceof BigDecimal bd) return bd;
        return new BigDecimal(val.toString());
    }

    private long toLong(Object val) {
        if (val == null) return 0L;
        if (val instanceof Number n) return n.longValue();
        return Long.parseLong(val.toString());
    }

    private Instant toUtcInstant(Object val) {
        if (val instanceof Instant i) return i;
        if (val instanceof Timestamp ts) return ts.toLocalDateTime().toInstant(ZoneOffset.UTC);
        if (val instanceof OffsetDateTime odt) return odt.toInstant();
        if (val instanceof LocalDateTime ldt) return ldt.toInstant(ZoneOffset.UTC);
        return Instant.parse(val.toString());
    }

    private static class DailyTotal {
        long count;
        BigDecimal revenue = BigDecimal.ZERO;
    }
}