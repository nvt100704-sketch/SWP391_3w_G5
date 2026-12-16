# Feature 11 — Customer Management (HungPT)
- UC-23: Admin and Staff module, authenticated role routes.
- UC-23.1: Paginated list of active/locked accounts, mask email/phone in API for both roles.
- UC-23.2: Click row for details; address presence only; no birth date, gender, email verification or shipping address in customer management. Order IDs use the current Order module format (#orderId).
- UC-23.3: Search partial name, exact customer ID, exact email or phone; filter Active/Locked.
- UC-23.4: Admin only, require reason 1–500 chars, confirm status, transaction + audit record + token version increment. Admin sees last 10 changes; Staff receives no audit reasons. Stale changes use HTTP 409.
- Pending verification and any legacy non-ACTIVE/LOCKED status are not shown or editable; no migration of legacy statuses is performed. Pending OTP remains an auth concern.
- Existing Customer Profile and order detail APIs keep their original role scopes. No production secrets, H2, seed data or launchers are included.

## Schema changes for review before PostgreSQL deployment
Project config currently uses Hibernate ddl-auto=update. Two additive changes: nullable customers.auth_version BIGINT (null interpreted as 0 for existing users) and customer_status_history (change_id BIGINT identity PK, customer_id and admin_id non-null FKs, previous_status/status VARCHAR(20), reason VARCHAR(500), changed_at TIMESTAMPTZ, index on customer_id,changed_at). Confirm with DB owner and back up the database. Optional reviewed SQL is in docs/UC23_SCHEMA_POSTGRES.sql; do not apply to a shared database without approval.
Old customer JWTs with no authVersion are interpreted as version 0; once an account is changed, its old token remains revoked even after unlocking. Customer frontend clears matching session on the next 401. Staff cannot change status, including by direct request.
