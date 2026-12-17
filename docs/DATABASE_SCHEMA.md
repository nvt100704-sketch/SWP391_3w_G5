# BookStore Management System (SWP391) — Locked PostgreSQL Schema (19 Tables)

> **MANDATORY SCHEMA CONTRACT**
> Only the **19 tables**, exact table names, column names, data types, PK/FK relationships, and unique constraints listed below are permitted. The customer address column is an explicitly requested addition.
> **DO NOT** create a 20th table (e.g., `product_variants`, `otp_tokens`, `refresh_tokens`) or invent extra columns.
> If a Use Case requires transient data (such as OTP or password reset tokens), **STOP** and ask the user how to handle it (e.g., in-memory cache / stateless token) instead of altering this schema.

---

## Soft Delete & Derived Values Rules
- **Soft Delete (`deleted_at`):** Respect `deleted_at` on `customers`, `staff`, `admins`, `categories`, `products`, `reviews`, and `vouchers`.
- **Available Stock:** `inventory.on_hand_quantity - inventory.reserved_quantity` (with `reserved_quantity <= on_hand_quantity`).

---

## Tables (1–19)

### 1. `customers`
Customer credentials, contact/profile data, and account status.
- **Columns:**
  - `address VARCHAR(500)` (nullable; customer profile address)
  - `customer_id BIGINT` (PK)
  - `email VARCHAR(254)` (UQ)
  - `password_hash VARCHAR(255)`
  - `full_name VARCHAR(150)`
  - `phone VARCHAR(20)`
  - `date_of_birth DATE`
  - `gender VARCHAR(20)`
  - `status VARCHAR(20)`
  - `email_verified_at TIMESTAMP`
  - `created_at TIMESTAMP`
  - `updated_at TIMESTAMP`
  - `deleted_at TIMESTAMP`
- **FK:** None.

### 2. `staff`
Staff credentials, account status, and administering admin.
- **Columns:**
  - `staff_id BIGINT` (PK)
  - `managed_by_admin_id BIGINT` (FK -> `admins.admin_id`)
  - `email VARCHAR(254)` (UQ)
  - `password_hash VARCHAR(255)`
  - `status VARCHAR(20)`
  - `email_verified_at TIMESTAMP`
  - `created_at TIMESTAMP`
  - `updated_at TIMESTAMP`
  - `deleted_at TIMESTAMP`

### 3. `admins`
Administrator credentials and account status.
- **Columns:**
  - `admin_id BIGINT` (PK)
  - `email VARCHAR(254)` (UQ)
  - `password_hash VARCHAR(255)`
  - `status VARCHAR(20)`
  - `email_verified_at TIMESTAMP`
  - `created_at TIMESTAMP`
  - `updated_at TIMESTAMP`
  - `deleted_at TIMESTAMP`
- **FK:** None.

### 4. `categories`
Product categories managed by admins.
- **Columns:**
  - `category_id BIGINT` (PK)
  - `name VARCHAR(150)` (UQ)
  - `description TEXT`
  - `status VARCHAR(20)`
  - `created_at TIMESTAMP`
  - `updated_at TIMESTAMP`
  - `deleted_at TIMESTAMP`
- **FK:** None.

### 5. `products`
One row per sellable item (category, price, description, main image URL).
- **Columns:**
  - `product_id BIGINT` (PK)
  - `managed_by_admin_id BIGINT` (FK -> `admins.admin_id`)
  - `name VARCHAR(255)`
  - `product_type VARCHAR(20)`
  - `description TEXT`
  - `status VARCHAR(20)`
  - `created_at TIMESTAMP`
  - `updated_at TIMESTAMP`
  - `deleted_at TIMESTAMP`
  - `category_id BIGINT` (FK -> `categories.category_id`)
  - `selling_price DECIMAL(15,2)`
  - `image_url TEXT`

### 6. `books`
Book-specific author and publisher names.
- **Columns:**
  - `product_id BIGINT` (PK, FK -> `products.product_id`)
  - `author_name VARCHAR(150)`
  - `publisher_name VARCHAR(150)`

### 7. `stationery`
Stationery-specific brand name.
- **Columns:**
  - `product_id BIGINT` (PK, FK -> `products.product_id`)
  - `brand_name VARCHAR(150)`

### 8. `inventory`
On-hand and reserved quantities per product (`reserved_quantity <= on_hand_quantity`).
- **Columns:**
  - `product_id BIGINT` (PK, FK -> `products.product_id`)
  - `on_hand_quantity INTEGER`
  - `reserved_quantity INTEGER`
  - `updated_at TIMESTAMP`

### 9. `inventory_receipts`
Stock import records; stock increases when saved.
- **Columns:**
  - `receipt_id BIGINT` (PK)
  - `product_id BIGINT` (FK -> `inventory.product_id`)
  - `imported_by BIGINT` (nullable FK -> `staff.staff_id`)
  - `imported_by_admin BIGINT` (nullable FK -> `admins.admin_id`)
  - Exactly one of `imported_by` and `imported_by_admin` must be set.
  - `quantity INTEGER`
  - `note TEXT`
  - `received_at TIMESTAMP`

### 10. `carts`
One persistent shopping cart per customer.
- **Columns:**
  - `cart_id BIGINT` (PK)
  - `customer_id BIGINT` (FK -> `customers.customer_id`, UQ)
  - `updated_at TIMESTAMP`

### 11. `cart_items`
One line per product in a cart with quantity and checkout selection flag.
- **Columns:**
  - `cart_item_id BIGINT` (PK)
  - `cart_id BIGINT` (FK -> `carts.cart_id`)
  - `product_id BIGINT` (FK -> `products.product_id`)
  - `quantity INT`
  - `is_selected BOOLEAN`
- **Constraint:** `UQ (cart_id, product_id)`

### 12. `orders`
Order status, recipient/shipping info, totals, and lifecycle timestamps.
- **Columns:**
  - `order_id BIGINT` (PK)
  - `customer_id BIGINT` (FK -> `customers.customer_id`)
  - `staff_id BIGINT` (FK -> `staff.staff_id`)
  - `voucher_id BIGINT` (FK -> `vouchers.voucher_id`)
  - `status VARCHAR(30)`
  - `payment_method VARCHAR(10)`
  - `recipient_name VARCHAR(150)`
  - `recipient_phone VARCHAR(20)`
  - `shipping_address TEXT`
  - `subtotal DECIMAL(15,2)`
  - `voucher_discount DECIMAL(15,2)`
  - `shipping_fee DECIMAL(15,2)`
  - `total_amount DECIMAL(15,2)`
  - `created_at TIMESTAMP`
  - `placed_at TIMESTAMP`
  - `confirmed_at TIMESTAMP`
  - `delivered_at TIMESTAMP`
  - `canceled_at TIMESTAMP`
  - `cancel_reason TEXT`
- **Constraint:** `UQ (customer_id)` while unresolved.

### 13. `order_items`
Snapshot of product name, quantity, and unit price at order time.
- **Columns:**
  - `order_item_id BIGINT` (PK)
  - `order_id BIGINT` (FK -> `orders.order_id`)
  - `product_id BIGINT` (FK -> `products.product_id`)
  - `product_name_snapshot VARCHAR(255)`
  - `quantity INT`
  - `unit_price DECIMAL(15,2)`
- **Constraint:** `UQ (order_id, product_id)`

### 14. `payments`
VNPay attempts or COD collection records.
- **Columns:**
  - `payment_id BIGINT` (PK)
  - `order_id BIGINT` (FK -> `orders.order_id`)
  - `method VARCHAR(10)`
  - `amount DECIMAL(15,2)`
  - `status VARCHAR(20)`
  - `merchant_ref VARCHAR(100)` (UQ)
  - `gateway_txn_ref VARCHAR(100)` (UQ)
  - `gateway_response_code VARCHAR(20)`
  - `confirmed_by BIGINT` (FK -> `staff.staff_id`)
  - `created_at TIMESTAMP`
  - `paid_at TIMESTAMP`

### 15. `reviews`
One review per customer and product with moderation details.
- **Columns:**
  - `review_id BIGINT` (PK)
  - `customer_id BIGINT` (FK -> `customers.customer_id`)
  - `product_id BIGINT` (FK -> `products.product_id`)
  - `rating SMALLINT`
  - `content TEXT`
  - `status VARCHAR(20)`
  - `created_at TIMESTAMP`
  - `moderated_by BIGINT` (FK -> `staff.staff_id`)
  - `moderated_at TIMESTAMP`
  - `deleted_at TIMESTAMP`
- **Constraint:** `UQ (customer_id, product_id)`

### 16. `review_replies`
Single staff reply per review.
- **Columns:**
  - `reply_id BIGINT` (PK)
  - `review_id BIGINT` (FK -> `reviews.review_id`, UQ)
  - `replied_by BIGINT` (FK -> `staff.staff_id`)
  - `content TEXT`
  - `created_at TIMESTAMP`

### 17. `notifications`
In-app message for a customer.
- **Columns:**
  - `notification_id BIGINT` (PK)
  - `recipient_id BIGINT` (FK -> `customers.customer_id`)
  - `created_by BIGINT` (FK -> `staff.staff_id`)
  - `title VARCHAR(200)`
  - `message TEXT`
  - `created_at TIMESTAMP`

### 18. `vouchers`
Voucher codes, discount rules, validity, usage limit, and status.
- **Columns:**
  - `voucher_id BIGINT` (PK)
  - `code VARCHAR(50)` (UQ)
  - `name VARCHAR(150)`
  - `discount_type VARCHAR(20)`
  - `discount_value DECIMAL(15,2)`
  - `min_order_value DECIMAL(15,2)`
  - `max_discount DECIMAL(15,2)`
  - `usage_limit INT`
  - `usage_limit_per_customer INT`
  - `starts_at TIMESTAMP`
  - `ends_at TIMESTAMP`
  - `status VARCHAR(20)`
  - `created_by BIGINT` (FK -> `admins.admin_id`)
  - `deleted_at TIMESTAMP`

### 19. `saved_vouchers`
Customer saved vouchers.
- **Columns:**
  - `customer_id BIGINT` (PK, FK -> `customers.customer_id`)
  - `voucher_id BIGINT` (PK, FK -> `vouchers.voucher_id`)
  - `saved_at TIMESTAMP`
