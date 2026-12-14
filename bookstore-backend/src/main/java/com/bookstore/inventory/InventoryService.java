package com.bookstore.inventory;

import com.bookstore.product.ProductRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
public class InventoryService {
    private final ProductRepository products;
    private final InventoryRepository inventory;

    public InventoryService(ProductRepository products, InventoryRepository inventory) {
        this.products = products;
        this.inventory = inventory;
    }

    @Transactional(readOnly = true)
    public Page<InventoryResponse> list(String keyword, int page) {
        var productPage = products.searchManagedProducts(keyword.strip(), "", PageRequest.of(Math.max(0, page), 12, Sort.by(Sort.Direction.DESC, "createdAt", "productId")));
        var ids = productPage.getContent().stream().map(p -> p.getProductId()).toList();
        Map<Long, Inventory> stocks = inventory.findByProductIdIn(ids).stream().collect(Collectors.toMap(Inventory::getProductId, Function.identity()));
        return productPage.map(product -> {
            Inventory stock = stocks.get(product.getProductId());
            return new InventoryResponse(product.getProductId(), product.getName(), product.getStatus(),
                    stock == null ? 0 : stock.getOnHandQuantity(), stock == null ? 0 : stock.getReservedQuantity(),
                    stock == null ? 0 : stock.getAvailableQuantity());
        });
    }
}
