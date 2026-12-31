# Admin & Management User Guide

## Access & Role Separation
- Open `/login` → **Staff / Admin** tab.
- Admins are strictly isolated to `/admin` (**Admin Console**) and cannot impersonate patients or view unnecessary clinical consultation notes.

## Chairman & Operations Overview (`GET /api/v1/admin/analytics`)
- Select **7d / 30d / 90d** to view live database aggregates (**zero identifiable patient medical records**):
  - Registered Patients (total & today)
  - Consultations (total, waiting, active, completed + 7-day bar chart)
  - Verified Doctors count
  - Inventory Alerts (total products, low stock ≤10, expiring ≤30 days)
  - Order & Revenue KPIs (`Total`, `To Pack`, `Shipped`, `Delivered`, `Revenue`)

## Order Dispatch & Status Management
- Filter orders by `ALL`, `PAID`, `PACKED`, `SHIPPED`, `DELIVERED`, or `CANCELLED`.
- Use one-click workflow buttons (**Mark as Packed →**, **Mark as Shipped →**, **Mark as Delivered →**) or manually pick a status + optional **Courier** & **Tracking Number**.
- Changes persist immediately to PostgreSQL, log to the append-only **AuditLog**, and reflect in the patient's `/portal`.

## Feature Switches & Security Logs
- Toggle `PHARMACY_STORE_LIVE`, `COD_ENABLED`, `FREE_CONSULTATION_ENABLED`, and `APPOINTMENTS_ENABLED` cleanly (auto-invalidates pharmacy response cache).
- Keep `PHARMACY_STORE_LIVE=false` in real-money production until pharmacy licences are verified and renewed.
- Review the **Append-Only Audit Logs** table at the bottom of `/admin` for security traceability.
