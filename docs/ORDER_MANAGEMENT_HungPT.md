# HungPT — UC-22 Manage Orders (revision 2)
Source: SWP391_3w_G5-main(4).zip, GitHub archive revision e273d888c97beff1424cf78b4ccc1b98a528ea1b.
The archive did not contain the previous Order Management implementation, so these files restore it while preserving the current group's route guards, Category, Review, Inventory and shared Button/CSS changes.

## UC and changes
- UC-22.1 View Orders: real database, latest first, 10 per page, whole row clickable, Admin and Staff.
- UC-22.2 View Order Record: one shared React detail component for Customer, Staff and Admin; thumbnail from current product image_url (fallback when absent/broken), historical product name and price snapshot, quantity, line totals, discount, shipping, total, recipient, payment and progress. Account and assigned staff shown only to management. No shipping timestamp invented.
- UC-22.3 Search Orders: exact order ID (including #), partial name/phone, case insensitive, literal wildcard escaping, status filter and pagination; query preserved on return.
- UC-22.4 Update Order Status: valid next statuses returned by server for list and detail. Staff and Admin use their own PATCH endpoints. Edit button beside status opens modal without opening detail. Require reason for management cancellation. Optimistic expectedStatus checked under pessimistic lock.
- Customer checkout: remove the blanket one-open-order check. A customer can create another COD or VNPay order with a new selected cart, even with an existing pending order. Keep customer lock, stock reservation, selected-item validation, expected total and separate payment records.
- Admin dashboard: actual order count and recent rows; unrelated KPIs remain original mock.
- Base main(4) already defines btn CSS and category permissions; do not overwrite group fixes.

## API
GET /api/{staff|admin}/orders?page=0&keyword=...&status=...
GET /api/{staff|admin}/orders/{id}
PATCH /api/{staff|admin}/orders/{id}/status
Payload: {"expectedStatus":"PENDING_CONFIRMATION","status":"CONFIRMED","cancelReason":null}

Only the corresponding active management role can access each API; customers retain own-order-only API.
No DB migration, column, dependency or .env changes. New response properties imageUrl, voucherDiscount and row.allowedStatuses are additive.
Existing orders.staff_id and payments.confirmed_by refer to Staff, not Admin. Admin updates leave any existing staff association intact; COD payment confirmed directly by Admin leaves confirmed_by null and the admin action is logged. Persistent admin audit would require a group-approved schema change.

## State transitions
| Current | Allowed management transitions | Effect |
|---|---|---|
| PENDING_CONFIRMATION (unpaid COD) | CONFIRMED, CANCELED | Reserve retained or released |
| CONFIRMED (unpaid COD) | SHIPPING, CANCELED | Consume reserve/on-hand or release reserve |
| CONFIRMED (paid VNPay) | SHIPPING | Consume reserve/on-hand |
| SHIPPING | DELIVERED | COD becomes PAID after money collected |
| PENDING_PAYMENT, CANCELED, PAYMENT_EXPIRED, DELIVERED | none | Gateway or terminal |

No manual VNPay payment confirmation or paid VNPay cancellation/refund. Cancellation only permitted before shipping. The gateway still owns pending VNPay expiry/retry/notification.

## Local verification
JDK 21, Node, PostgreSQL. Keep existing private .env in bookstore-backend. From backend run mvnw.cmd spring-boot:run; from frontend npm ci then npm run dev. Defaults are 8080/5173. For Apache on 8080, run backend on 8081 and change local Vite proxy to 8081; do not commit machine-specific overrides.
Verify two successive COD orders after adding/selecting cart products again; then Customer history, full-card click, thumbnails, detail and cancellation. As Staff/Admin, test full-row click, filters, beside-status edit, invalid/stale transition rejection and payment/inventory changes. Test with group PostgreSQL and VNPay sandbox separately.

Testing done on Java 21 and frontend tsc/Vite build; executable demo H2 mode ran HTTP regression tests.
