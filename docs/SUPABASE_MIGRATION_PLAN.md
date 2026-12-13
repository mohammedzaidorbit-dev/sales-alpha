# AlphaStock — Supabase Migration Plan

This guide outlines the exact 8-step process to transition AlphaStock from browser **Demo Mode** (`localStorage`) to a live multi-tenant **Supabase PostgreSQL + Auth + RLS** backend.

> **Important:** UI components already communicate strictly through `src/lib/services/*`, so no page or UI rewrite is required during migration.

---

## Step 1 — Create the Supabase Project & Environment Keys

1. Create a new project in the [Supabase Dashboard](https://supabase.com/dashboard).
2. Copy the **Project URL** and **Publishable (`anon`) Key** from **Project Settings → API**.
3. Create `.env.local` locally (never commit it) and populate:
   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
   ```
4. Never expose `SUPABASE_SERVICE_ROLE_KEY` in any `NEXT_PUBLIC_*` variable or client module.

---

## Step 2 — Run the SQL Migrations in Order

Open the **Supabase SQL Editor** and execute the repository's SQL scripts sequentially:
1. `supabase/migrations/001_initial_schema.sql` — Creates all 12 tables, unique constraints (`business_id, sku` and `business_id, invoice_number`), negative-stock check constraints, `updated_at` triggers, and indexes. Also add `cost_price` column on `sale_items` and payment/cancellation columns on `purchases` if updating an existing DB.
2. `supabase/migrations/002_rls_policies.sql` — Creates `current_user_business_id()` / `current_user_role()` `SECURITY DEFINER` helpers, enables RLS on all 12 tables, and installs tenant + role policies.
3. `supabase/migrations/003_atomic_rpcs_and_triggers.sql` — Installs atomic transaction functions (`create_sale_atomic`, `create_purchase_atomic`, `cancel_sale_atomic`), stock audit triggers, and auth profile hooks.

---

## Step 3 — Verify Row Level Security (RLS) Policies per Role & Business

Confirm every table has `ENABLE ROW LEVEL SECURITY` active:
- **Multi-tenant boundary**: All queries scope strictly to `business_id = public.current_user_business_id()`.
- **Owner**: Full read/write/delete on all tables for their `business_id` and `businesses` update rights.
- **Manager**: Manage products, categories, suppliers, customers, purchases, inventory adjustments, and sales cancellations; blocked from deleting the business or editing user roles.
- **Cashier**: Read-only access to active products/categories/customers (`purchase_price` omitted in cashier views/RPCs), create sales, and `SELECT` limited strictly to `sales.user_id = auth.uid()`.

---

## Step 4 — Replace `src/lib/services/*` Implementations with Supabase Queries

Swap `demoStore` calls in each service file for authenticated Supabase browser/server client queries (`src/lib/supabase/client.ts` or Server Actions), preserving exact TypeScript return shapes:
- `src/lib/services/categories.ts` → `.from("categories")`
- `src/lib/services/suppliers.ts` → `.from("suppliers")`
- `src/lib/services/customers.ts` → `.from("customers")`
- `src/lib/services/products.ts` → `.from("products")` and `.from("stock_movements")`
- `src/lib/services/purchases.ts` → `.from("purchases")` & atomic RPCs
- `src/lib/services/sales.ts` → `.from("sales")` / `.from("sale_items")` & atomic RPCs
- `src/lib/services/notifications.ts` → `.from("notifications")`
- `src/lib/services/dashboard.ts` & `src/lib/services/reports.ts` → Aggregated SQL views or Supabase queries

---

## Step 5 — Enable Supabase Auth Instead of Demo Login

- Because `getSupabaseEnv().isConfigured` becomes `true` once env vars are set, `src/lib/supabase/middleware.ts`, `/login`, `/register`, `/onboarding`, `/forgot-password`, `/reset-password`, and `/auth/callback` automatically switch from Demo Mode to live **Supabase Auth**.
- Remove or hide the Demo Role Switcher UI in production builds when `isDemoMode` is `false` (already gated behind `isDemoMode` in `Topbar` and `DashboardShell`).

---

## Step 6 — Move Stock-Changing Operations into Atomic Database Functions (RPCs)

To guarantee race-free concurrency across multiple cashiers/terminals:
- `createSale()` → call `supabase.rpc("create_sale_atomic", ...)` to lock `products` rows (`FOR UPDATE`), validate stock, insert `sales` + `sale_items` (including `cost_price`), decrement `products.current_stock`, insert `stock_movements`, and trigger `notifications` in a single ACID transaction.
- `createPurchase()` → call `supabase.rpc("create_purchase_atomic", ...)` to increment stock and log `"purchase"` movements atomically.
- `cancelSale()` / `returnSaleItems()` / `cancelPurchase()` → run inside `PL/pgSQL` `SECURITY INVOKER` / guarded RPCs so stock restorations and non-negative guards cannot partially commit.

---

## Step 7 — Set Up Supabase Storage for Product & Logo Images

1. Create a public/signed Storage bucket `alphastock-assets` with folder prefix `{business_id}/...`.
2. Add Storage RLS policies allowing authenticated `owner` and `manager` roles to upload/delete images only under their own `business_id` prefix.
3. Wire file upload controls in `ProductFormModal` (`image_url`) and `SettingsWorkspace` (`logo_url`) to store returned public URLs.

---

## Step 8 — Test Multi-Tenant & Role Policies End-to-End

1. Sign up two independent businesses (**Business A** and **Business B**) via `/register` and verify Business A cannot read or mutate Business B rows via the Supabase REST API (`403` / `0 rows`).
2. Create Manager and Cashier users under Business A and test:
   - Cashier calling `DELETE /rest/v1/products` or `RPC cancel_sale_atomic` is rejected at the database level.
   - Cashier querying `sales` sees only rows where `user_id = auth.uid()`.
   - Attempting a sale exceeding `current_stock` rolls back cleanly with zero orphaned invoice rows.
