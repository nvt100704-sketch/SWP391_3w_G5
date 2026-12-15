package com.bookstore.order;
import org.springframework.web.bind.annotation.*;
import org.springframework.data.domain.*;
import org.springframework.transaction.annotation.Transactional;
import java.util.List;
import java.math.BigDecimal;
import java.time.Instant;
@RestController
@RequestMapping("/api/admin/orders")
public class ManagedOrderController {
    private final OrderRepository orders;
    private final OrderService service;
    public ManagedOrderController(OrderRepository orders, OrderService service) { this.orders = orders; this.service = service; }
    public record Row(Long id, String recipientName, String recipientPhone, ShopOrder.Status status, BigDecimal totalAmount, Instant createdAt) {}
    public record Result(List<Row> items, int page, int totalPages) {}
    public record StatusRequest(ShopOrder.Status status, String reason) {}
    @PatchMapping("/{id}/status")
    public OrderResponse.Detail update(@PathVariable Long id, @RequestBody StatusRequest request) { return service.updateManagedStatus(id, request.status(), request.reason()); }
    @GetMapping("/{id}")
    public OrderResponse.Detail detail(@PathVariable Long id) { return service.managedDetail(id); }
    @GetMapping @Transactional(readOnly = true)
    public Result list(@RequestParam(defaultValue="0") int page, @RequestParam(defaultValue="") String keyword, @RequestParam(required=false) ShopOrder.Status status) {
        String term = keyword.strip(); Long id = null;
        try { id = Long.valueOf(term.startsWith("#") ? term.substring(1) : term); } catch (NumberFormatException ignored) {}
        String pattern = "%" + term.replace("!","!!").replace("%","!%").replace("_","!_") + "%";
        var result = orders.searchManaged(status, pattern, id, PageRequest.of(Math.max(0,page), 20, Sort.by(Sort.Direction.DESC,"createdAt","id")));
        return new Result(result.map(o -> new Row(o.id,o.recipientName,o.recipientPhone,o.status,o.totalAmount,o.createdAt)).getContent(),result.getNumber(),result.getTotalPages());
    }
}
