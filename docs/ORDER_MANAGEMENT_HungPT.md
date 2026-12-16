# HungPT — UC-22 Manage Orders

Base source: SWP391_3w_G5-main(1).zip, GitHub archive revision
`87b58991ad78cb900f8ad9cd25b24fbc5d29a033` (16/12/2026).

## Scope and API

| UC | Function | API |
|---|---|---|
| UC-22.1 | View Orders, sort newest first, 10/page | GET /api/staff/orders or /api/admin/orders |
| UC-22.2 | View Order Record, customer, recipient, items, payment and timestamps | GET /api/staff/orders/{id} or /api/admin/orders/{id} |
| UC-22.3 | Search Orders, combine keyword and status, pagination | GET /api/staff/orders?keyword=...&status=...&page=0 (also admin) |
| UC-22.4 | Update Order Status, server-validated transitions | PATCH /api/staff/orders/{id}/status |
| UC-22 | Integrate navigation, dashboard order data, and regression checklist | /staff/orders, /admin/orders |

Staff signs in and opens `/staff/orders`; `/staff/orders/:id` displays details and permitted actions.
Admin opens `/admin/orders` and `/admin/orders/:id` (read-only).
An authenticated staff user who follows an old `/admin/orders` link is redirected to the staff path,
and the converse applies to the admin. Customer order routes and APIs remain customer-only.
Disabled/deleted Staff or Admin accounts are rejected by the management service.
The role split concerns this order module, not other admin modules.

Search: exact order ID (also #ID), partial recipient or customer name, partial recipient phone;
case-insensitive names, literal LIKE wildcards, optional exact state and zero-based page.
List uses actual persisted orders, not mock data. Dashboard total orders and recent orders now
use management API; other dashboard reporting/KPIs remain demo data outside the order scope.

## Workflow

| Current | Manual Staff action | Effects |
|---|---|---|
| PENDING_CONFIRMATION, unpaid COD | CONFIRMED | confirmed_at, staff_id; reserved stock stays held |
| PENDING_CONFIRMATION or CONFIRMED, unpaid COD | CANCELED | reason, canceled_at, staff_id; release reservation; payment FAILED |
| CONFIRMED, unpaid COD or paid VNPay | SHIPPING | staff_id; release reservation and decrease on-hand once |
| SHIPPING, COD or paid VNPay | DELIVERED | delivered_at, staff_id; collect COD payment (PAID, paid_at, confirmed_by); do not reduce stock again |
| PENDING_PAYMENT (VNPay) | none | Existing gateway/IPN/expiry logic owns payment confirmation |
| CANCELED, DELIVERED, PAYMENT_EXPIRED | none | terminal |

Paid VNPay cancellation is intentionally unavailable without a refund workflow. Pending VNPay may
not be confirmed manually. To deliver COD, ensure the money has been collected first.
Staff request example:

```json
{"expectedStatus":"PENDING_CONFIRMATION","status":"CONFIRMED","cancelReason":null}
```

The backend locks the order using existing pessimistic locking; it checks expectedStatus
and actual payment state before any side effects. Repeated/stale and forbidden transitions
return 409. Missing order is 404, invalid keyword/status/request is 400, unauthorized is
401/403. No new table, column, dependency, or migration; existing `ShopOrder`,
`OrderItem`, `OrderPayment`, Inventory, customer checkout, and VNPay IPN are reused.
This avoids the obsolete separate Order entity and extra version column in the old patch.
The newest acting staff is stored in existing orders.staff_id.

## Verify on local setup

1. Use JDK 21, Node.js, PostgreSQL; configure the existing backend .env (DB_URL,
   DB_USERNAME, DB_PASSWORD and group keys). Keep it private; do not replace or commit it.
2. From bookstore-backend: `mvnw.cmd spring-boot:run`; from bookstore-frontend:
   `npm ci` then `npm run dev`. Defaults: backend 8080, frontend 5173.
3. As Customer, select in-stock products in cart and create COD order. Note order ID and inventory.
4. Log out, log in as Staff, search #ID at /staff/orders, open details, confirm. Check assigned staff and confirmed_at.
5. Ship, then deliver after COD collected. Verify reserved and on-hand decrease at shipping
   only, status DELIVERED and payment PAID at delivery.
6. Sign in as Customer; check order history/details show DELIVERED.
7. New COD order: cancel before shipping with a reason; verify reservation is returned,
   on-hand unchanged, status CANCELED and customer sees reason.
8. Try stale update, skipping status, customer/admin calling PATCH, anonymous calling list:
   validate 409/403/401 as appropriate.
9. For VNPay use the team's sandbox settings; pending orders have no manual confirmation.
   A gateway-confirmed paid order can ship but must not be canceled through this module.
10. Sign in as Admin, verify list and details read-only and Dashboard recent order links.
11. Try empty search, status filter, page next/previous and returning from details.
12. Inspect browser console and PostgreSQL logs. Do not test payment with production transactions.

Optional automated test: companion OrderManagementIntegrationTest.java is supplied separately
(the repository ignores src/test/). Copy it under
bookstore-backend/src/test/java/com/bookstore/order/ then run `mvnw.cmd test`.
It uses H2 in PostgreSQL compatibility mode with a private in-memory database, not the group's .env.
No live VNPay call is made. For final acceptance repeat with the group's PostgreSQL and VNPay sandbox.
