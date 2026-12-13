# Security Policy & Architecture

## Overview

AlphaStock is an inventory, POS billing, and sales analytics application built with Next.js App Router, TypeScript, Tailwind CSS, Zod, and Supabase-ready services.

This repository currently runs in **Demo Mode** (`localStorage` persistence) when `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` are not configured.

---

## Implemented Security Controls (Current State)

1. **Centralized Role-Based Access Control (RBAC)**
   - Permissions for `owner`, `manager`, and `cashier` are defined once in `src/lib/auth/permissions.ts` (`ROLE_PERMISSIONS`, `can()`, `canAccessRoute()`).
   - Enforced at multiple layers:
     - Route boundaries via `src/components/auth/server-role-gate.tsx`
     - Sidebar & UI action guards (Cashiers cannot view Reports, Settings, Suppliers, Purchases, Inventory valuation, or purchase cost/profit fields)
     - Service-layer checks (e.g., Cashiers see only their own sales in `listSales()` and cannot call `cancelSale()`)
2. **Input & Schema Validation**
   - Shared Zod validation schemas live in `src/lib/validations/auth.ts` and `src/lib/validations/entities.ts`.
   - Business rules enforce non-negative prices, stock >= 0, unique SKU per business, customer selection when dues > 0, and return quantities capped by unreturned sold quantities.
3. **Output Encoding & CSV Formula Injection Protection**
   - React JSX automatically escapes rendered strings.
   - `escapeCsvCell()` in `src/lib/utils/security.ts` escapes quotes/newlines and neutralizes spreadsheet formula injection (`=`, `+`, `-`, `@`, `\t`, `\r`) across all CSV exports.
4. **HTTP Security Headers**
   - Configured in `next.config.ts`: `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, and `Permissions-Policy`.
5. **Secret Hygiene**
   - Zero secret keys, tokens, or `SUPABASE_SERVICE_ROLE_KEY` values exist in client bundles or committed files. `.gitignore` ignores all `.env*` files while keeping `.env.example` committed with blank placeholders.

---

## Demo-Mode Limitations

- **Client-Side State**: In Demo Mode, data resides in browser `localStorage`, and demo role switching updates a browser cookie (`alphastock_demo_role`) so all three roles can be tested without credentials.
- **No Real Authentication Session Verification**: Real cryptographic authentication and database enforcement require connecting Supabase Auth and Postgres RLS.

---

## Required Checklist Before Production Deployment

1. **Enable Supabase Auth & Verified Sessions**: Configure `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`; never expose `SUPABASE_SERVICE_ROLE_KEY` to client code.
2. **Run Database Migrations & Row Level Security (RLS)**: Apply `supabase/migrations/001_initial_schema.sql`, `002_rls_policies.sql`, and `003_atomic_rpcs_and_triggers.sql` so multi-tenant isolation (`business_id`) and role checks are enforced inside PostgreSQL.
3. **Server-Side Validation & Atomic RPCs**: Validate all Server Action / Route Handler payloads with the shared Zod schemas in `src/lib/validations/` and execute stock-changing mutations inside atomic Postgres RPCs (`create_sale_atomic`, `create_purchase_atomic`, `cancel_sale_atomic`).
4. **HTTPS, CSP & Storage Policies**: Serve strictly over HTTPS (Vercel default), configure a Content-Security-Policy header if external image hosts are added, and restrict Supabase Storage bucket policies for logos/product images.
5. **Automated Database Backups**: Enable Supabase daily Point-in-Time Recovery (PITR) or scheduled exports.

---

## Reporting a Vulnerability

If you discover a security issue in this project, please open a private security report with steps to reproduce and avoid posting sensitive credentials publicly.
