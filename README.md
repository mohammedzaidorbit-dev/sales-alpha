# AlphaStock — Digital Inventory and Sales Management System

> **Smart Inventory. Better Business.**

AlphaStock is a modern, full-stack SaaS web application built with **Next.js App Router, TypeScript, Tailwind CSS, Recharts, Zod, and Supabase-ready architecture**. It empowers small and medium retail businesses to manage product catalogs, live stock levels, supplier purchases, fast POS billing, A4/80mm thermal PDF invoices, customer dues, returns, automated low-stock alerts, and 14 real-time analytical reports.

---

## Table of Contents

- [Key Features](#key-features)
- [Tech Stack](#tech-stack)
- [Screenshot Placeholders](#screenshot-placeholders)
- [Quick Start (Demo Mode)](#quick-start-demo-mode)
- [Available Scripts](#available-scripts)
- [Folder Structure](#folder-structure)
- [Demo Accounts & Roles](#demo-accounts--roles)
- [Deployment (Vercel)](#deployment-vercel)
- [Future Scope](#future-scope)

---

## Key Features

- **Landing Page & Auth Flow**: Branded landing page (`/`), login/register/reset flows, and one-click Demo Mode launch with zero configuration required.
- **Dashboard Analytics**: Date-range filtering (`Today`, `7 Days`, `30 Days`, `This Month`, `Custom`), 9 period-over-period KPIs, 6 interactive Recharts charts (Sales Trend, Sales vs Purchases, Top 10 Products, Category Donut, Payment Split Donut, Peak Business Hours), Low-Stock Alerts, Slow-Moving Products, and Top Customers.
- **Products, Categories, Suppliers & Customers**: Full CRUD with Zod validation, unique SKU enforcement, category deletion protection, customer due ledgers, and supplier purchase histories.
- **Inventory Control**: Live stock badges (`In Stock`, `Low Stock`, `Out of Stock`), safe stock adjustments preventing negative inventory, movement audit ledger, and CSV export.
- **Purchases & Stock-In**: Multi-line purchase orders with duplicate merging, automatic stock increase, optional cost-price update, partial payments, and safe purchase cancellation checks.
- **POS Billing & Invoices**: Barcode/SKU scanner support (`F2`, `F9`, `Esc`), per-item and bill discounts, round-off, Cash/UPI/Card/Credit support, held bills, dual **A4 & 80mm Thermal** invoice layouts, client-side PDF download (`jsPDF`), and print CSS.
- **Sales, Returns & Dues**: Partial item returns with stock restoration, invoice cancellation (Owner/Manager only), and partial/full due settlement.
- **Reports Center**: 14 financial, tax, valuation, dues, and operational reports with exact CSV exports and print support.
- **Alert System & Settings**: Duplicate-free low-stock alerts with auto-resolution on restock, `/notifications` feed, simulated owner email alert preview, and JSON backup/restore.

---

## Tech Stack

- **Framework**: Next.js 16 (App Router, Turbopack, Cache Components)
- **Language**: TypeScript 5
- **Styling**: Tailwind CSS v4 + shadcn-style accessible UI primitives
- **Charts & PDF**: Recharts 3, jsPDF 4, Lucide React
- **Validation**: Zod 4 (shared schemas across forms and service layer)
- **Backend Ready**: `@supabase/supabase-js` & `@supabase/ssr` + SQL migrations (`supabase/migrations/`)
- **Testing**: Vitest 5

---

## Screenshot Placeholders

| Screen | Description |
|---|---|
| `Landing Page (/)` | Branded hero, feature highlights, preview cards, and Try Live Demo / Login actions. |
| `Analytics Dashboard (/dashboard)` | Date presets, 9 KPI cards with `%` comparisons, 6 Recharts visualizations, and insight panels. |
| `POS Billing (/pos)` | Split catalog grid & cart checkout, barcode scan, discounts, held bills, and A4/80mm PDF invoices. |
| `Reports Center (/reports)` | 14 interactive reports (P&L, Tax Summary, Stock Valuation, Dues, Staff Sales) with CSV export. |

---

## Quick Start (Demo Mode)

AlphaStock runs completely out of the box in **Demo Mode** (`localStorage`-persisted) with **no Supabase credentials required**.

```bash
# 1. Install dependencies
npm install

# 2. Optional: copy environment template (leave blank for Demo Mode)
cp .env.example .env.local

# 3. Start the development server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) and click **Try Live Demo**.

---

## Available Scripts

| Command | Description |
|---|---|
| `npm run dev` | Start Next.js development server on `http://localhost:3000` |
| `npm run build` | Build optimized production bundle |
| `npm run start` | Start production server |
| `npm run lint` | Run ESLint across codebase |
| `npm run typecheck` | Run TypeScript compiler check (`tsc --noEmit`) |
| `npm test` | Run Vitest automated unit & E2E logic suite |

---

## Folder Structure

```text
alphastock/
├── .github/workflows/ci.yml        # CI pipeline (lint, typecheck, test, build)
├── docs/                           # Project report, schema, migration plan, user manual
├── supabase/migrations/            # PostgreSQL schema, RLS policies & atomic RPCs
├── src/
│   ├── __tests__/                  # Vitest automated business logic & E2E tests
│   ├── app/                        # Next.js App Router pages, layouts & error boundaries
│   │   ├── (dashboard)/            # Protected workspace routes (/dashboard, /pos, /reports, etc.)
│   │   ├── login/, register/, ...  # Authentication & onboarding routes
│   │   ├── page.tsx                # Public AlphaStock landing page
│   │   ├── not-found.tsx           # Custom 404 page
│   │   └── global-error.tsx        # Global error boundary
│   ├── components/                 # Feature UI modules & reusable UI primitives
│   │   ├── auth/, categories/, customers/, dashboard/, inventory/
│   │   ├── layout/, notifications/, products/, purchases/, reports/
│   │   ├── sales/, settings/, shared/, suppliers/, ui/
│   ├── hooks/                      # Custom React hooks
│   ├── lib/
│   │   ├── auth/                   # Centralized RBAC permissions & server guards
│   │   ├── services/               # Data service abstraction layer
│   │   ├── supabase/               # Browser, server & middleware clients
│   │   ├── utils/                  # PDF generator, formatting, CSV & security helpers
│   │   ├── validations/            # Shared Zod schemas
│   │   ├── demo-data.ts            # Realistic initial sample dataset
│   │   └── demo-store.ts           # Persistent localStorage store
│   └── types/                      # TypeScript & Supabase database types
├── SECURITY.md
├── TEST_CASES.md
└── package.json
```

---

## Demo Accounts & Roles

Use the **Demo Role Switcher** in the Topbar or Settings (`/settings`) to preview role isolation live:

| Role | Demo Account | Permissions Summary |
|---|---|---|
| **Owner** | `aarav@alphastock.demo` | Full access across Dashboard, Products, Inventory, Purchases, POS, Sales, Customers, Suppliers, Reports, Notifications, Settings & Backups. |
| **Manager** | `neha@alphastock.demo` | Operational access: Products, Categories, Inventory, Purchases, POS, Sales (including cancellations/returns), Customers, Suppliers, Reports, Alerts. No Settings. |
| **Cashier** | `rohan@alphastock.demo` | Counter access: POS Billing, viewing personal sales only, viewing active Products & Customers. Purchase costs, gross profit, reports, purchases, and settings are blocked. |

---

## Deployment (Vercel)

1. Push this repository to GitHub.
2. Import the repository into **Vercel** (`Next.js` framework preset auto-detected).
3. Leave environment variables empty to deploy directly in **Demo Mode**.
4. When ready for production Supabase persistence, add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` in **Vercel Project Settings → Environment Variables** and follow [`docs/SUPABASE_MIGRATION_PLAN.md`](docs/SUPABASE_MIGRATION_PLAN.md).

---

## Future Scope

- Connecting live Supabase Auth, PostgreSQL RLS, and Atomic RPCs (`docs/SUPABASE_MIGRATION_PLAN.md`)
- Multi-branch warehouse transfers & barcode label PDF sheet printing
- Automated WhatsApp/email scheduled invoice & reorder digest delivery
- Mobile PWA offline POS queue with background sync
