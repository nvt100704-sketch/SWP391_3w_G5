-- Apply once to an existing inventory_receipts table before running the updated backend.
BEGIN;
ALTER TABLE inventory_receipts ADD COLUMN IF NOT EXISTS imported_by_admin BIGINT;
ALTER TABLE inventory_receipts ALTER COLUMN imported_by DROP NOT NULL;
ALTER TABLE inventory_receipts ADD CONSTRAINT fk_inventory_receipts_admin FOREIGN KEY (imported_by_admin) REFERENCES admins(admin_id);
ALTER TABLE inventory_receipts ADD CONSTRAINT chk_inventory_receipts_actor CHECK ((imported_by IS NULL) <> (imported_by_admin IS NULL));
COMMIT;
