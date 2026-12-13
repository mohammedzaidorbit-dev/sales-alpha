# AlphaStock — College Project Report

**Project Title:** AlphaStock — Digital Inventory and Sales Management System  
**Tagline:** Smart Inventory. Better Business.

---

## 1. Abstract

Small and medium-sized retail enterprises frequently rely on fragmented spreadsheets or manual paper ledgers to track inventory quantities, supplier purchases, point-of-sale billing, and tax calculations. This causes stockouts, billing errors, unrecorded credit dues, and lack of profit visibility. **AlphaStock** is a full-stack web-based Inventory, POS Billing, and Sales Analytics system designed using Next.js App Router, TypeScript, Tailwind CSS, Recharts, Zod, and a Supabase PostgreSQL backend architecture. The platform centralizes catalog management, real-time stock movements, supplier replenishment, thermal/A4 invoicing, customer credit tracking, automated low-stock alerts, and 14 real-time financial reports under strict role-based access control (`owner`, `manager`, `cashier`).

---

## 2. Introduction

Modern retail operations demand real-time synchronization between the billing counter and the stockroom. Every item sold at the counter must immediately reduce on-hand stock, trigger low-stock alerts when thresholds are crossed, compute tax slabs accurately, and update profitability analytics. AlphaStock delivers an intuitive browser-first workspace supporting zero-setup Demo Mode (`localStorage` persistence) alongside complete SQL migrations and Row Level Security policies for cloud deployment on Supabase.

---

## 3. Problem Statement

Traditional shop workflows suffer from:
1. **Inventory Desynchronization**: Manual stock counts drift from actual sales and damaged/returned items.
2. **Lack of Profit & Tax Visibility**: Store owners lack real-time Cost of Goods Sold (COGS), gross margin, and input vs. output tax reporting.
3. **Uncontrolled Employee Access**: Counter staff often gain unrestricted visibility into wholesale purchase costs, supplier margins, or bill deletion capabilities.
4. **Slow Reordering**: Low-stock items are noticed only after a customer leaves empty-handed.

---

## 4. Objectives

- Build a fast, responsive web POS & inventory application usable on desktop (`1280px+`), tablet (`768px`), and mobile (`360px`).
- Prevent negative stock mathematically across POS sales, manual adjustments, and purchase cancellations.
- Track an immutable `stock_movements` audit ledger for every stock increase and decrease.
- Provide dual-format invoices (**A4** and **80mm Thermal**) with print and client-side PDF export.
- Enforce centralized Role-Based Access Control (`owner`, `manager`, `cashier`) across routes, UI controls, service functions, and database RLS policies.
- Maintain a clean service-layer abstraction (`src/lib/services/*`) enabling seamless transition from Demo Mode to Supabase PostgreSQL.

---

## 5. Scope

- **In Scope**: Business profile & workspace settings, product & category catalog, supplier & customer directories, purchase orders & payables, POS billing & held bills, invoices & PDF downloads, returns & cancellations, inventory adjustments & audit logs, low-stock alert center, 14 exportable CSV/Print reports, and role-scoped dashboard analytics.
- **Out of Scope**: Live third-party payment gateway processing (payments are recorded manually by method: Cash, UPI, Card, Credit), multi-warehouse inter-branch shipping, and real SMTP email dispatch.

---

## 6. Existing vs. Proposed System

| Aspect | Existing Manual / Spreadsheet System | Proposed AlphaStock System |
|---|---|---|
| Stock Updates | Manual end-of-day updates; prone to drift | Automatic per POS sale, return, purchase, and audit adjustment |
| Negative Stock | Frequent overselling mistakes | Hard blocked in service & database constraints |
| Billing & Invoices | Handwritten bills or separate billing tool | Integrated POS with barcode scan, discounts, and A4/80mm PDF |
| Access Control | Shared spreadsheets with full cost exposure | Strict RBAC isolating purchase costs, profits, and cancellations |
| Analytics & GST | Hours of manual formula building | Live Dashboard KPIs + 14 single-source reports with safe CSV export |

---

## 7. System Requirements

### Software Requirements
- **Frontend**: Next.js 16, React 19, TypeScript 5, Tailwind CSS v4
- **Validation & Visualization**: Zod 4, Recharts 3, jsPDF 4, date-fns 4
- **Testing & CI**: Vitest 5, ESLint 10, GitHub Actions
- **Database & Auth (Target Cloud)**: Supabase (PostgreSQL 15+, Supabase Auth, Row Level Security)

### Hardware Requirements
- **Client**: Any modern browser (Chrome, Edge, Firefox, Safari) on mobile, tablet, or desktop (`2 GB+ RAM`)
- **Server**: Node.js `20+` runtime / Vercel serverless deployment

---

## 8. System Architecture

AlphaStock enforces a clean 4-layer architecture:
1. **Presentation Layer (`src/app`, `src/components`)**: Responsive React UI components using Tailwind CSS and Recharts; never accesses the database directly.
2. **Authorization & Validation Layer (`src/lib/auth`, `src/lib/validations`)**: Centralized `ROLE_PERMISSIONS`, `ServerRoleGate`, Next.js `proxy.ts` session checks, and shared Zod schemas.
3. **Service Abstraction Layer (`src/lib/services/*`)**: Clean TypeScript functions (`createSale`, `createPurchase`, `adjustProductStock`, `getDashboardAnalytics`, `getFullReportsBundle`, `reconcileLowStockAlerts`) backed by `demoStore` in Demo Mode or Supabase RPCs in Production Mode.
4. **Persistence Layer (`demo-store.ts` / `supabase/migrations/`)**: `localStorage` state in Demo Mode; normalized PostgreSQL tables with RLS and atomic transactions in Supabase Mode.

---

## 9. Module Description

- **Dashboard**: Date-filtered KPI cards with prior-period comparison, sales trends, sales vs purchases, category/payment donuts, peak hours, low-stock alerts, slow-moving SKUs, and top customers.
- **Products & Categories**: Catalog CRUD, SKU uniqueness, barcode metadata, margin warnings, product movement history, and category delete guards.
- **Inventory**: Real-time status classification, damage/correction adjustments, audit history table, and CSV export.
- **Purchases**: Supplier POs, dynamic line totals, price-update prompts, due settlement, PO cancellation reversal checks, and 1-click reorder from low stock.
- **POS & Sales**: Keyboard-accelerated checkout (`F2`/`F9`/`Esc`), held bills, partial/credit dues, A4/80mm PDF receipts, partial returns, and owner/manager sale cancellations.
- **Reports**: 14 unified reports reconciling identically with Dashboard metrics, featuring filtered CSV exports and print views.
- **Notifications & Settings**: Duplicate-free low-stock alerts with auto-resolution, email digest preview, invoice defaults, role switcher, and JSON backup/restore.

---

## 10. Database Design

AlphaStock models **12 core tables**:
`businesses`, `profiles`, `categories`, `suppliers`, `products`, `customers`, `purchases`, `purchase_items`, `sales`, `sale_items`, `stock_movements`, and `notifications`.

Key relational constraints:
- `products`: `UNIQUE (business_id, sku)` and `CHECK (current_stock >= 0)`
- `sales`: `UNIQUE (business_id, invoice_number)`
- `purchases`: `UNIQUE (business_id, invoice_number)`
- `profiles.role`: `CHECK (role IN ('owner', 'manager', 'cashier'))`

---

## 11. Entity-Relationship (ER) Diagram

```mermaid
erDiagram
    BUSINESSES ||--o{ PROFILES : employs
    BUSINESSES ||--o{ CATEGORIES : organizes
    BUSINESSES ||--o{ SUPPLIERS : sources_from
    BUSINESSES ||--o{ PRODUCTS : stocks
    BUSINESSES ||--o{ CUSTOMERS : serves
    BUSINESSES ||--o{ PURCHASES : records
    BUSINESSES ||--o{ SALES : bills
    BUSINESSES ||--o{ STOCK_MOVEMENTS : audits
    BUSINESSES ||--o{ NOTIFICATIONS : triggers

    CATEGORIES ||--o{ PRODUCTS : classifies
    SUPPLIERS ||--o{ PRODUCTS : supplies
    SUPPLIERS ||--o{ PURCHASES : fulfills

    PURCHASES ||--|{ PURCHASE_ITEMS : contains
    PRODUCTS ||--o{ PURCHASE_ITEMS : replenished_by

    CUSTOMERS ||--o{ SALES : places
    SALES ||--|{ SALE_ITEMS : includes
    PRODUCTS ||--o{ SALE_ITEMS : sold_in
    PRODUCTS ||--o{ STOCK_MOVEMENTS : tracks
```

---

## 12. Data Flow Diagrams (DFD)

### Level 0 — Context Diagram
```mermaid
flowchart LR
    Owner["Owner / Manager / Cashier"] -->|"POS Bills, POs, Stock Edits, Queries"| AlphaStock["AlphaStock System"]
    AlphaStock -->|"Invoices (PDF/Print), KPIs, 14 Reports, Alerts"| Owner
    AlphaStock <-->|"Transactions & Audit Logs"| Store["Demo Store / Supabase PostgreSQL"]
```

### Level 1 — POS Sale & Stock Alert Data Flow
```mermaid
flowchart TD
    UI["POS Checkout Form"] --> Zod["Zod Validation & Role Check"]
    Zod --> StockCheck{"Stock >= Requested Qty?"}
    StockCheck -->|No| Reject["Block Sale (Insufficient Stock)"]
    StockCheck -->|Yes| Tx["createSale() / create_sale_atomic"]
    Tx --> Deduct["Update products.current_stock"]
    Tx --> Movement["Insert stock_movements (type: sale)"]
    Deduct --> AlertCheck{"Stock <= reorder_level?"}
    AlertCheck -->|Yes| AlertEngine["Create/Escalate Unread Alert (No Duplicates)"]
    AlertCheck -->|No| Done["Return Invoice INV-000xxx"]
    AlertEngine --> Done
```

---

## 13. Use Cases

1. **UC-01 Checkout Bill**: Cashier scans product barcode, applies customer & payment method, generates sequential invoice PDF, and deducts stock automatically.
2. **UC-02 Restock Low Inventory**: Manager clicks Reorder on a low-stock alert, submits a supplier Purchase Order, increases stock, and auto-resolves the active stock alert.
3. **UC-03 Process Partial Return**: Manager opens a completed sale, selects returned item quantities, restores inventory, and adjusts net revenue/dues cleanly.
4. **UC-04 Monthly Financial Audit**: Owner opens Reports → P&L / Tax Summary / Stock Valuation and exports safe CSV sheets for accounting.

---

## 14. UI Screens Description

- **Public Landing (`/`)**: Introduces AlphaStock with preview widgets, feature cards, and Demo/Login triggers.
- **Responsive Shell**: Collapsible desktop sidebar, mobile slide-out drawer, global product search (`Ctrl+K`), dark mode toggle, notification bell dropdown, and live role switcher.
- **Accessible Tables & Modals**: Every data table wraps horizontally on `360px` mobile screens; destructive actions (Delete, Cancel, Reset) require `ConfirmDialog` confirmation.

---

## 15. Testing & Results

- **Automated Verification**: Vitest unit & E2E suite (`9/9` assertions passing) validating totals/tax/round-off, stock changes, negative-stock prevention, returns/cancellations, duplicate-free low-stock alerts, sequential invoices, RBAC permissions, CSV formula escaping, and Dashboard vs. Reports revenue parity.
- **Manual / Integration Matrix**: 45 documented test cases in [`TEST_CASES.md`](../TEST_CASES.md) covering all modules, security boundaries, and cross-browser responsive layouts.
- **Build & Security Audits**: `tsc --noEmit`, `eslint`, `npm audit` (`0` vulnerabilities), and `next build` all pass cleanly.

---

## 16. Limitations

- Demo Mode stores state per browser in `localStorage`; clearing site data or switching browsers resets demo state unless exported via JSON backup.
- Multi-user real-time synchronization and cryptographic password sessions require enabling Supabase Mode (`docs/SUPABASE_MIGRATION_PLAN.md`).
- Email alert previews simulate owner digests in the UI rather than sending live SMTP emails.

---

## 17. Future Scope

- Live Supabase cloud synchronization and automated database backups
- Thermal ESC/POS direct Bluetooth USB printing support
- Multi-store branch inventory transfers and staff shift cash reconciliation
- Scheduled email/WhatsApp notifications via Supabase Edge Functions

---

## 18. Conclusion

AlphaStock fulfills every functional, architectural, security, and usability goal of a modern small-business digital inventory and POS platform. By combining clean TypeScript engineering, strict negative-stock invariants, role-scoped data isolation, real-time financial reporting, and ready-to-run SQL migrations, AlphaStock provides an immediately usable solution and a solid foundation for production cloud deployment.
