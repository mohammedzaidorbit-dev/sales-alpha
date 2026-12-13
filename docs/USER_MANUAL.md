# AlphaStock — User Manual

Welcome to **AlphaStock** (*Smart Inventory. Better Business.*). This manual guides **Shop Owners**, **Managers**, and **Cashiers** through daily store operations.

---

## Getting Started (Demo Mode)

1. Open AlphaStock in your browser (`http://localhost:3000`).
2. Click **Try Live Demo** on the landing page (or **Continue with Demo Account** on `/login`).
3. To test different permission levels anytime, use the **Role Switcher** in the Topbar (`Owner`, `Manager`, `Cashier`) or in **Settings → Demo Users & Role Management**.

---

## 1. Shop Owner Guide

The **Owner** has unrestricted access to every workspace, financial metric, user role preview, and workspace backup control.

### Setting Up Store Details (`/settings`)
- Update **Business Profile** (Business Name, Owner Name, Phone, Email, GST Number, Currency, Address, and Logo URL). These appear automatically on A4 and 80mm thermal PDF invoices.
- Configure **Invoice & Alert Settings**:
  - **Invoice Prefix** (e.g., `INV` or `AS`)
  - **Default Tax Rate (%)** & **Default Receipt Size** (`A4` or `80mm Thermal`)
  - **Invoice Footer Message**
  - **Low-Stock Alert System**: toggle alerts on/off, set default reorder threshold for new products, and set recipient email for the simulated digest preview.
- Use **JSON Backup & Restore** to download an offline `.json` backup or restore an exported file.
- Use **Load Sample Data** to restore the sample dataset or **Reset Demo Data** to start with zero transactions.

### Reviewing Financial Health (`/dashboard` & `/reports`)
- Switch date presets (`Today`, `7 Days`, `30 Days`, `This Month`, `Custom`) to inspect real-time sales, average bill value, gross profit estimate, and period-over-period `%` changes.
- Open `/reports` to view **14 dedicated reports** including **Profit & Loss**, **Stock Valuation**, **Receivables & Payables**, and **GST Tax Summary**. Click **Export CSV** or **Print Report** anytime.

---

## 2. Store Manager Guide

The **Manager** handles day-to-day catalog, inventory, procurement, and sales supervision (without access to business settings or backups).

### Managing Products & Categories (`/products`, `/categories`)
- Add products with unique SKUs, barcodes, category/supplier links, purchase & selling prices, tax rates, opening stock, and reorder levels.
- Deactivate discontinued SKUs or delete unused items via confirmation dialogs. Categories with assigned products are protected from accidental deletion.

### Stock Control & Reordering (`/inventory`, `/purchases`)
- Inspect live stock status badges (**In Stock**, **Low Stock**, **Out of Stock**).
- Click **Adjust Stock** to record shelf damage, returns, or audit corrections (negative stock is automatically blocked).
- Click **Reorder** on any low-stock product in Dashboard or Inventory to jump to **New Purchase** (`/purchases/new`) pre-filled with the suggested replenishment quantity (`reorder_level * 2 - current_stock`).
- Record partial/full supplier payments or cancel a mistaken Purchase Order from `/purchases/[id]`.

### Supervising Alerts (`/notifications`)
- Check the Topbar bell icon or open `/notifications` to filter unread/low-stock alerts, mark items read, or preview the **Simulated Owner Email Alert**.
- Alerts clear automatically once stock is replenished above the reorder threshold.

### Handling Returns & Cancellations (`/sales/[id]`)
- Open any invoice to record customer due settlements (**Record Due Payment**), restore partial items (**Return Items**), or void a bill (**Cancel Sale** with reason).

---

## 3. Cashier Guide

The **Cashier** interface is streamlined for rapid counter checkout while protecting wholesale costs, business profits, and store settings.

### Creating a POS Bill (`/pos`)
1. Press **`F2`** to focus search, scan a barcode (or type a SKU/name), and press **`Enter`** to add directly to the cart (press **`Esc`** to clear search).
2. Filter products by category chips. Out-of-stock products cannot be added, and quantities cannot exceed available stock.
3. Adjust line item quantities (`+`/`-` or direct input) and apply per-item or bill-level discounts (fixed or `%`).
4. Select a **Customer** (required if recording a **Partial**, **Pending**, or **Credit** due) or click **+ New Customer** inline.
5. Choose payment method (`Cash`, `UPI`, `Card`, `Credit`), enter received cash to preview change due, or click **Hold Bill** to park an order and resume it later from **Held Bills**.
6. Press **`F9`** (or click **Complete Sale**) to generate the sequential invoice, then **Print** or **Download PDF** in **A4** or **80mm Thermal** format.

### Viewing Personal Bills (`/sales`)
- Cashiers can review bills created under their own account, print customer copies, and process customer due collections or returns on their own bills. Purchase prices, gross profit metrics, and store settings remain hidden.
