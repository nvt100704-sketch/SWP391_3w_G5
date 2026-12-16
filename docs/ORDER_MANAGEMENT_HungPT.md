# HungPT — UC-22 Manage Orders (revision 4)

Base: SWP391_3w_G5-main (1).zip, GitHub archive revision 4c657c76364a040be01a504f474a75bd45fbc9b2.
This revision builds on the group's combined main. No database migration, environment/port changes, replacement inventory logic, dependencies. The V3-only OrderCode helper is removed to restore the shared order ID format.

## UC-22 updates
- UC-22.1 View Orders: Admin and Staff share the real list; remove Refresh/Reset from list, preserve search and pagination. The entire row navigates to the detail; keyboard-accessible code link remains. Customer history uses the entire card as link.
- UC-22.2 View Order Record: shared detail sections with thumbnails (current product image, fallback if unavailable), name/price snapshot, line totals, shipping, discount, payment, recipient and progress. Management-only account/staff info remains separate.
- UC-22.3 Search Orders: exact real order ID (with or without #), partial recipient/customer name/phone, five visible status filters. The UI displays #orderId across Admin, Staff, Customer, and Admin Dashboard, consistent with the Customer Management module. Existing DB IDs, FKs, routes and authorization remain unchanged.
- UC-22.4 Update Order Status: direct action buttons next to the badge in both management list and detail. No generic Edit dropdown. Each action confirms the selected transition; cancellation requires reason and delivery of COD confirms collection. Server checks role, current and target statuses under order lock. Existing Staff assignment is retained for Admin actions.
- Customer checkout: consecutive orders with new selected cart items remain permitted; stock reservation, selected-item and expected-total checks remain in place.

## Five visible order statuses and server transitions

| Current (visible) | Actions | Inventory/payment |
|---|---|---|
| Chờ xác nhận (PENDING_CONFIRMATION, unpaid COD) | Xác nhận; Hủy đơn | Retain reservation or release |
| Đã xác nhận (CONFIRMED) | Đang giao; Đã giao | Existing markShipped(orderId) settles stock; direct delivery also records delivery/COD paid |
| Đang giao (SHIPPING) | Đã giao | No additional stock settlement; COD paid |
| Đã giao (DELIVERED) | None | Terminal |
| Đã hủy (CANCELED) | None | Terminal |

VNPay's existing internal PENDING_PAYMENT and PAYMENT_EXPIRED remain untouched for gateway safety. They display/filter as Chờ xác nhận and Đã hủy respectively, with actual payment status shown separately. No management action before successful online payment, no manual VNPay confirmation/refund. Admin cannot cancel confirmed or shipped orders. Direct CONFIRMED -> DELIVERED calls markShipped once before delivery in the same transaction. Existing InventoryService writes EXPORT/RELEASE history; no additional stock deduction code.

## Group integration
- Group customer routes and CustomerLayout remain: /customer/profile, /customer/profile/edit, /customer/change-password, /customer/orders, /customer/orders/:id, /customer/vouchers, /customer/reviews, /customer/notifications. Checkout and VNPay return target the canonical customer orders route; legacy /orders URLs remain supported.
- Cart passes the applied voucher code to checkout. GET /api/orders/checkout accepts optional voucherCode; POST /api/orders accepts optional voucherCode. The backend recomputes the subtotal, uses VoucherService validation/calculation, includes voucher discount in totals and persists existing orders.voucher_id and voucher_discount. Shipping is computed on pre-discount subtotal, consistent with cart's merchandise-only preview.
- Usage limit is counted globally across orders, including active reservations, excluding canceled/expired orders. Voucher lock serializes limit check and order placement; expectedTotal protects against changed totals. No changes to other voucher administration logic. A successful COD order for total 0 is allowed, but online gateway cannot charge 0 (select COD instead).
- Saved vouchers are displayed by the existing /customer/vouchers route; the public voucher page links there instead of rendering a duplicate saved tab.
- Product management already creates INACTIVE products with zero inventory. Product/cart use Inventory.getAvailableQuantity(); keep group's implementation.
- Existing admin order permissions, customer ownership and Staff association rules are preserved. Persistent admin audit would require separate schema design; Admin updates are logged.

## APIs/verification
GET /api/{staff|admin}/orders?page=0&keyword=...&status=...
GET /api/{staff|admin}/orders/{id}
PATCH /api/{staff|admin}/orders/{id}/status
Payload: {"expectedStatus":"PENDING_CONFIRMATION","status":"CONFIRMED","cancelReason":null}
Response uses the original orderId; display as #orderId. Checkout still exposes voucher totals and code.
Build with Java 21 and frontend npm ci / npm run build. The demo uses isolated H2 (not the group's PostgreSQL). Real PostgreSQL, real VNPay sandbox callbacks and visual/manual browser/Windows launcher verification remain for the group; do not infer those passed from the demo.
