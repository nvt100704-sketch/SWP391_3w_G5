# UC-22 Manage Orders
Admin and Staff: /admin/orders. List, detail, search and status update reuse existing checkout entities and inventory reservation logic.
COD: pending confirmation -> confirmed -> shipping -> delivered (records COD payment); cancellation before shipping releases reservation. Paid VNPay orders cannot be canceled here; refunds require separate workflow. Pending online payment and expiry remain owned by the existing payment flow.
Manual verification: customer creates COD order; staff lists, searches by ID/name/phone, opens detail, confirms, ships and delivers; verify stock and payment. Create a second COD order and cancel with reason. Verify customer receives 403 for admin API and invalid transitions are rejected.
