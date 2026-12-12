# BookStore Management System (SWP391) — Project Context

> **Project Source of Truth**
> All architecture, scope, database constraints, and coding conventions in this document are binding for all agents and contributors.

---

## 1. Tech Stack & Architecture Overview

### 1.1 Backend (`bookstore-backend/`)
- **Framework:** Java Spring Boot (Maven `pom.xml`, `application.yml`)
- **Architecture:** **Flat Package-by-Feature** with **17 packages** under `com.bookstore`:
  - **Feature Packages (14):**
    - `auth`
    - `customer`
    - `profile`
    - `catalog`
    - `product`
    - `category`
    - `cart`
    - `order`
    - `inventory`
    - `feedback`
    - `voucher`
    - `notification`
    - `staff`
    - `report`
  - **Shared Packages (3):**
    - `common/config`
    - `common/security`
    - `common/exception`

#### Backend Design Rules
- **Strict 3-tier flow:** `Controller -> Service -> Repository (Spring Data JPA)`
- **Concrete Services only:** Use concrete `XxxService` classes directly — **DO NOT** create `XxxService` interfaces with `XxxServiceImpl` classes.
- **DTO separation:** Separate DTOs into `XxxRequest` and `XxxResponse`.
  - `Service` returns `XxxResponse`.
  - `Controller` wraps it in `ResponseEntity<XxxResponse>`.
- **Exception handling:** Use a unified `BusinessException` under `common/exception/`.

---

### 1.2 Frontend (`bookstore-frontend/`)
- **Framework:** React + TypeScript
- **Folder Structure:**
  - `src/pages/`
    - `LoginPage.tsx`
    - `RegisterPage.tsx`
    - `ProductPage.tsx`
    - `CartPage.tsx`
    - `CheckoutPage.tsx`
    - `staff/`
    - `admin/`
  - `src/components/`
    - `Header.tsx`
    - `Footer.tsx`
    - `ProductCard.tsx`
    - Shared UI components
  - `src/api/`
    - `axiosClient.ts`
    - `authApi.ts`
    - `productApi.ts`
    - `orderApi.ts`
  - `src/context/AuthContext.tsx`
  - `src/routes/AppRoutes.tsx`
  - `src/main.tsx`

---

### 1.3 Database
- **Engine:** PostgreSQL with **19 tables**.
- **Critical Schema Constraints:**
  - **NO** `product_variants` table.
  - Product prices are stored in `products`.
  - Stock quantities are stored in `inventory`.
  - Category filtering uses `categoryId`.
- Never invent tables, columns, or relationships not present in the approved 19-table schema.

### 1.4 Target Directory Blueprint (Reference Only — DO NOT Pre-Scaffold)
Use the tree below as the **strict naming & placement blueprint**. Do **not** pre-create empty folders, `.gitkeep` files, or placeholder files ahead of time; create only what the active Use Case requires.

```text
bookstore-backend/
├── pom.xml
└── src/main/
    ├── resources/
    │   └── application.yml
    └── java/com/bookstore/
        ├── auth/
        ├── customer/
        ├── profile/
        ├── catalog/
        ├── product/
        ├── category/
        ├── cart/
        ├── order/
        ├── inventory/
        ├── feedback/
        ├── voucher/
        ├── notification/
        ├── staff/
        ├── report/
        └── common/
            ├── config/
            ├── security/
            └── exception/

bookstore-frontend/
├── package.json
└── src/
    ├── main.tsx
    ├── pages/
    │   ├── LoginPage.tsx
    │   ├── RegisterPage.tsx
    │   ├── ProductPage.tsx
    │   ├── CartPage.tsx
    │   ├── CheckoutPage.tsx
    │   ├── staff/
    │   └── admin/
    ├── components/
    │   ├── Header.tsx
    │   ├── Footer.tsx
    │   └── ProductCard.tsx
    ├── api/
    │   ├── axiosClient.ts
    │   ├── authApi.ts
    │   ├── productApi.ts
    │   └── orderApi.ts
    ├── context/
    │   └── AuthContext.tsx
    └── routes/
        └── AppRoutes.tsx
```

---

## 2. Scope (Current Ownership — 10 Use Cases)

### Feature 01: Authentication
- `UC-01`: Register
- `UC-02`: Verify Email
- `UC-08`: Login (Customer & Staff/Admin)
- `UC-09`: Forgot Password
- `UC-10`: Reset Password

### Feature 02: Product Browsing
- `UC-03` to `UC-07`: Product browsing & search/filter/detail flows (must display both `ACTIVE` and `OUT_OF_STOCK` products).

---

## 3. Coding Principles (KISS & DRY)
- Keep code minimal, clean, simple, and highly reusable.
- Avoid over-engineering and unnecessary abstractions.
- **DO NOT** install extra third-party libraries without explicit user approval.
- Reuse existing components, helpers, and shared modules before creating new ones.
