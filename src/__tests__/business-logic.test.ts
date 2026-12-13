import fs from "node:fs";
import path from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import {
  can,
  canAccessRoute,
  ROUTE_PERMISSIONS,
} from "@/lib/auth/permissions";
import { adminPath } from "@/lib/constants";
import { demoStore } from "@/lib/demo-store";
import { createCategory } from "@/lib/services/categories";
import { createCustomer } from "@/lib/services/customers";
import {
  getDashboardAnalytics,
  switchDemoUserRole,
  updateBusinessProfile,
  updateWorkspaceSettings,
} from "@/lib/services/dashboard";
import { listNotifications } from "@/lib/services/notifications";
import { adjustProductStock, createProduct } from "@/lib/services/products";
import { cancelPurchase, createPurchase } from "@/lib/services/purchases";
import { getFullReportsBundle } from "@/lib/services/reports";
import {
  cancelSale,
  createSale,
  generateNextInvoiceNumber,
  listSales,
  returnSaleItems,
} from "@/lib/services/sales";
import { createSupplier } from "@/lib/services/suppliers";
import { formatCurrency, formatDateOnly } from "@/lib/utils";
import { computeGstSplit, numberToIndianRupeesWords } from "@/lib/utils/gst";
import { escapeCsvCell } from "@/lib/utils/security";

describe("AlphaStock Critical Business Logic (Empty-Start Mode)", () => {
  beforeEach(() => {
    demoStore.resetBlank();
    switchDemoUserRole("owner");
  });

  it("starts empty of transactional data when blank-reset, preloads 14 auto-parts categories & Hubli defaults, and returns 0s on dashboard and reports", async () => {
    const state = demoStore.getState();
    expect(state.products).toHaveLength(0);
    expect(state.categories).toHaveLength(14);
    expect(state.suppliers).toHaveLength(0);
    expect(state.customers).toHaveLength(0);
    expect(state.purchases).toHaveLength(0);
    expect(state.purchaseItems).toHaveLength(0);
    expect(state.sales).toHaveLength(0);
    expect(state.saleItems).toHaveLength(0);
    expect(state.stockMovements).toHaveLength(0);
    expect(state.notifications).toHaveLength(0);
    expect(state.users).toHaveLength(3); // owner, manager, cashier preserved
    expect(state.business.name).toBe("AlphaStock");
    expect(state.business.gst_number).toBeNull();
    expect(state.business.city).toBe("Hubli");
    expect(state.business.state).toBe("Karnataka");
    expect(state.business.state_code).toBe("29");
    expect(state.business.currency).toBe("INR");

    const dash = await getDashboardAnalytics({ preset: "month" });
    for (const kpi of dash.kpis) {
      expect(kpi.rawValue).toBe(0);
    }
    expect(dash.topProducts).toHaveLength(0);
    expect(dash.categorySales).toHaveLength(0);
    expect(dash.paymentMethodSplit).toHaveLength(0);
    expect(dash.lowStockAlerts).toHaveLength(0);
    expect(dash.recentSales).toHaveLength(0);
    expect(dash.slowMovingProducts).toHaveLength(0);
    expect(dash.topCustomers).toHaveLength(0);

    const reports = await getFullReportsBundle({
      startDate: dash.range.startDate,
      endDate: dash.range.endDate,
    });
    expect(reports.dailySales).toHaveLength(0);
    expect(reports.monthlySales).toHaveLength(0);
    expect(reports.productSales).toHaveLength(0);
    expect(reports.stockValuation).toHaveLength(0);
    expect(reports.lowStock).toHaveLength(0);
    expect(reports.stockMovements).toHaveLength(0);
    expect(reports.dues).toHaveLength(0);
    expect(reports.profitLoss.netSalesIncludingTax).toBe(0);
    expect(reports.profitLoss.grossProfit).toBe(0);
    expect(reports.taxSummary.outputTaxSales).toBe(0);
  });

  it("calculates line totals, per-item & bill discounts, tax, and round-off accurately", async () => {
    const customer = await createCustomer({ name: "Priya Sharma" });
    const product = await createProduct({
      name: "Logitech MX Keys Mini",
      sku: "TECH-104",
      unit: "pcs",
      purchase_price: 6800,
      selling_price: 8499,
      tax_rate: 18,
      current_stock: 10,
      reorder_level: 3,
      is_active: true,
    });

    const sale = await createSale({
      customer_id: customer.id,
      discount_amount: 150.4,
      round_off: true,
      payment_method: "upi",
      payment_status: "paid",
      items: [
        {
          product_id: product.id,
          quantity: 2,
          unit_price: 8499,
          discount_amount: 998,
          tax_rate: 18,
        },
      ],
    });

    expect(sale.subtotal).toBe(16000);
    expect(sale.tax_amount).toBe(2880);
    expect(sale.discount_amount).toBe(150.4);
    expect(sale.total_amount).toBe(18730);
    expect(sale.items[0].cost_price).toBe(6800);
  });

  it("decreases stock on sale and increases stock on purchase", async () => {
    const supplier = await createSupplier({ name: "Apex Distributors" });
    const customer = await createCustomer({ name: "Walk-in Account" });
    const product = await createProduct({
      name: "Wireless Keyboard",
      sku: "KB-001",
      supplier_id: supplier.id,
      unit: "pcs",
      purchase_price: 1000,
      selling_price: 1500,
      tax_rate: 18,
      current_stock: 20,
      reorder_level: 5,
      is_active: true,
    });

    await createSale({
      customer_id: customer.id,
      payment_method: "cash",
      payment_status: "paid",
      items: [{ product_id: product.id, quantity: 3 }],
    });

    const afterSale = demoStore
      .getState()
      .products.find((p) => p.id === product.id)!;
    expect(afterSale.current_stock).toBe(17);

    await createPurchase({
      supplier_id: supplier.id,
      invoice_number: "PO-TEST-9001",
      purchase_date: "2026-12-10",
      payment_status: "paid",
      items: [
        {
          product_id: product.id,
          quantity: 10,
          purchase_price: 1000,
          tax_rate: 18,
        },
      ],
    });

    const afterPurchase = demoStore
      .getState()
      .products.find((p) => p.id === product.id)!;
    expect(afterPurchase.current_stock).toBe(27);
  });

  it("prevents stock from ever going negative across sales, adjustments, and purchase cancellations", async () => {
    const supplier = await createSupplier({ name: "OfficeHub" });
    const customer = await createCustomer({ name: "Retail Buyer" });
    const prod = await createProduct({
      name: "Ink Cartridge",
      sku: "INK-01",
      supplier_id: supplier.id,
      unit: "pcs",
      purchase_price: 1450,
      selling_price: 1990,
      tax_rate: 18,
      current_stock: 3,
      reorder_level: 2,
      is_active: true,
    });

    await expect(
      createSale({
        customer_id: customer.id,
        payment_method: "cash",
        payment_status: "paid",
        items: [{ product_id: prod.id, quantity: 4 }],
      })
    ).rejects.toThrow(/Insufficient stock/);

    await expect(
      adjustProductStock({
        productId: prod.id,
        quantityDelta: -8,
        movementType: "damage",
        reason: "damage",
        note: "Test negative guard",
      })
    ).rejects.toThrow(/Cannot reduce stock below 0/);

    const purchase = await createPurchase({
      supplier_id: supplier.id,
      invoice_number: "PO-NEG-TEST",
      purchase_date: "2026-12-10",
      payment_status: "paid",
      items: [
        { product_id: prod.id, quantity: 5, purchase_price: 1450, tax_rate: 18 },
      ],
    });
    await createSale({
      customer_id: customer.id,
      payment_method: "cash",
      payment_status: "paid",
      items: [{ product_id: prod.id, quantity: 8 }],
    });

    await expect(
      cancelPurchase(purchase.id, "Attempt illegal reversal")
    ).rejects.toThrow(/negative/);
  });

  it("restores stock and updates revenue on partial return and sale cancellation", async () => {
    const customer = await createCustomer({ name: "Studio Buyer" });
    const prod = await createProduct({
      name: "NVMe SSD 1TB",
      sku: "SSD-1TB",
      unit: "pcs",
      purchase_price: 5200,
      selling_price: 6890,
      tax_rate: 18,
      current_stock: 15,
      reorder_level: 5,
      is_active: true,
    });

    const sale = await createSale({
      customer_id: customer.id,
      payment_method: "credit",
      payment_status: "pending",
      items: [{ product_id: prod.id, quantity: 4 }],
    });

    expect(
      demoStore.getState().products.find((p) => p.id === prod.id)!.current_stock
    ).toBe(11);

    const ret = await returnSaleItems(
      sale.id,
      [{ saleItemId: sale.items[0].id, quantity: 1 }],
      "Damaged seal"
    );
    expect(ret.total_refund).toBeGreaterThan(0);
    expect(
      demoStore.getState().products.find((p) => p.id === prod.id)!.current_stock
    ).toBe(12);

    const cancelled = await cancelSale(sale.id, "Order aborted", "manager");
    expect(cancelled.is_cancelled).toBe(true);
    expect(cancelled.due_amount).toBe(0);
    expect(
      demoStore.getState().products.find((p) => p.id === prod.id)!.current_stock
    ).toBe(15);
  });

  it("creates low-stock alerts without duplicates while active and auto-resolves on restock", async () => {
    const supplier = await createSupplier({ name: "Cable Supply" });
    const newProd = await createProduct({
      name: "USB-C Braided Cable 2m",
      sku: "CBL-200",
      supplier_id: supplier.id,
      unit: "pcs",
      purchase_price: 200,
      selling_price: 499,
      tax_rate: 18,
      current_stock: 12,
      reorder_level: 10,
      is_active: true,
    });

    await adjustProductStock({
      productId: newProd.id,
      quantityDelta: -4,
      movementType: "adjustment",
      reason: "correction",
      note: "First drop",
    });

    const alertsAfterFirstDrop = (await listNotifications()).filter(
      (n) => n.type === "low_stock" && n.title.includes(newProd.name)
    );
    expect(alertsAfterFirstDrop).toHaveLength(1);
    expect(alertsAfterFirstDrop[0].is_read).toBe(false);

    await adjustProductStock({
      productId: newProd.id,
      quantityDelta: -3,
      movementType: "adjustment",
      reason: "correction",
      note: "Second drop",
    });
    const alertsAfterSecondDrop = (await listNotifications()).filter(
      (n) => n.type === "low_stock" && n.message.includes(newProd.sku)
    );
    expect(alertsAfterSecondDrop).toHaveLength(1);

    await createPurchase({
      supplier_id: supplier.id,
      invoice_number: "PO-RESTOCK-200",
      purchase_date: "2026-12-10",
      payment_status: "paid",
      items: [
        {
          product_id: newProd.id,
          quantity: 15,
          purchase_price: 200,
          tax_rate: 18,
        },
      ],
    });

    const resolvedAlert = (await listNotifications()).find(
      (n) => n.id === alertsAfterFirstDrop[0].id
    );
    expect(resolvedAlert?.is_read).toBe(true);
    expect(resolvedAlert?.title).toContain("[Resolved]");
    expect(demoStore.getState().activeLowStockAlerts[newProd.id]).toBeUndefined();
  });

  it("generates unique sequential invoice numbers respecting configured prefix", async () => {
    const prod = await createProduct({
      name: "Mouse",
      sku: "MS-01",
      unit: "pcs",
      purchase_price: 500,
      selling_price: 900,
      tax_rate: 18,
      current_stock: 10,
      reorder_level: 2,
      is_active: true,
    });

    expect(generateNextInvoiceNumber()).toBe("INV-000001");
    await createSale({
      customer_id: null,
      payment_method: "cash",
      payment_status: "paid",
      items: [{ product_id: prod.id, quantity: 1 }],
    });
    expect(generateNextInvoiceNumber()).toBe("INV-000002");

    await updateWorkspaceSettings({ invoicePrefix: "AS" });
    expect(generateNextInvoiceNumber()).toBe("AS-000001");
  });

  it("enforces RBAC permission matrix, route gates, and cashier isolation", async () => {
    expect(can("owner", "manage", "settings")).toBe(true);
    expect(can("manager", "update", "sales")).toBe(true);
    expect(can("cashier", "view", "pos")).toBe(true);
    expect(can("cashier", "view", "reports")).toBe(false);
    expect(can("cashier", "view", "settings")).toBe(false);
    expect(can("cashier", "view", "purchases")).toBe(false);
    expect(canAccessRoute("cashier", adminPath("/reports"))).toBe(false);
    expect(canAccessRoute("cashier", adminPath("/settings"))).toBe(false);
    expect(canAccessRoute("cashier", adminPath("/pos"))).toBe(true);
    expect(canAccessRoute("manager", adminPath("/categories"))).toBe(true);
    // Unmapped /admin routes must fail closed (denied by default)
    expect(canAccessRoute("owner", "/admin/unmapped-secret-route")).toBe(false);
    expect(canAccessRoute(null, adminPath("/dashboard"))).toBe(false);
    // Public AlphaCars routes remain accessible
    expect(canAccessRoute(null, "/")).toBe(true);
    expect(canAccessRoute(null, "/cars")).toBe(true);

    // Ensure every concrete dashboard route directory under src/app/(admin)/admin/(dashboard)
    // is explicitly mapped in ROUTE_PERMISSIONS (fails if any new /admin route lacks an entry).
    const dashboardDir = path.resolve(
      process.cwd(),
      "src/app/(admin)/admin/(dashboard)"
    );
    const routeDirs = fs
      .readdirSync(dashboardDir, { withFileTypes: true })
      .filter((entry) => entry.isDirectory() && entry.name !== "access-denied")
      .map((entry) => adminPath(`/${entry.name}`));

    const mappedPrefixes = new Set(ROUTE_PERMISSIONS.map((r) => r.prefix));
    for (const route of routeDirs) {
      expect(mappedPrefixes.has(route)).toBe(true);
    }

    const prod = await createProduct({
      name: "Monitor",
      sku: "MON-01",
      unit: "pcs",
      purchase_price: 9000,
      selling_price: 12000,
      tax_rate: 18,
      current_stock: 10,
      reorder_level: 2,
      is_active: true,
    });
    const ownerSale = await createSale({
      customer_id: null,
      payment_method: "cash",
      payment_status: "paid",
      items: [{ product_id: prod.id, quantity: 1 }],
    });

    switchDemoUserRole("cashier");
    const cashierId = demoStore.getState().activeUserId;
    const cashierSale = await createSale({
      customer_id: null,
      payment_method: "cash",
      payment_status: "paid",
      items: [{ product_id: prod.id, quantity: 1 }],
    });

    const cashierSales = await listSales({
      viewerRole: "cashier",
      viewerUserId: cashierId,
    });
    expect(cashierSales.map((s) => s.id)).toEqual([cashierSale.id]);

    await expect(
      cancelSale(ownerSale.id, "Unauthorized", "cashier")
    ).rejects.toThrow(/Forbidden/);
  });

  it("escapes CSV values and neutralizes formula injection prefixes", () => {
    expect(escapeCsvCell("Normal Text")).toBe("Normal Text");
    expect(escapeCsvCell('Item "Pro", v2')).toBe('"Item ""Pro"", v2"');
    expect(escapeCsvCell("=SUM(A1:A5)")).toBe("\"'=SUM(A1:A5)\"");
    expect(escapeCsvCell("+cmd|' /C calc'!A0")).toBe("\"'+" + "cmd|' /C calc'!A0\"");
    expect(escapeCsvCell("-10+2")).toBe("\"'-10+2\"");
    expect(escapeCsvCell("@evil")).toBe("\"'@evil\"");
  });

  it("executes full end-to-end flow from empty store and reconciles Dashboard with Sales Report", async () => {
    const category = await createCategory({ name: "Peripherals" });
    const supplier = await createSupplier({ name: "Apex Tech" });
    const customer = await createCustomer({ name: "Priya Sharma" });

    const skuProd = await createProduct({
      name: "Logitech Pebble Mouse",
      sku: "E2E-101",
      category_id: category.id,
      supplier_id: supplier.id,
      unit: "pcs",
      purchase_price: 1000,
      selling_price: 1500,
      tax_rate: 18,
      current_stock: 5,
      reorder_level: 4,
      is_active: true,
    });

    await createPurchase({
      supplier_id: supplier.id,
      invoice_number: "PO-E2E-101",
      purchase_date: new Date().toISOString().slice(0, 10),
      payment_status: "paid",
      items: [
        {
          product_id: skuProd.id,
          quantity: 10,
          purchase_price: 1000,
          tax_rate: 18,
        },
      ],
    });

    const sale = await createSale({
      customer_id: customer.id,
      payment_method: "upi",
      payment_status: "paid",
      items: [{ product_id: skuProd.id, quantity: 4 }],
    });
    expect(sale.invoice_number).toBe("INV-000001");

    await returnSaleItems(
      sale.id,
      [{ saleItemId: sale.items[0].id, quantity: 1 }],
      "Size mismatch"
    );
    expect(
      demoStore.getState().products.find((p) => p.id === skuProd.id)!.current_stock
    ).toBe(12);

    const dash = await getDashboardAnalytics({ preset: "month" });
    const reports = await getFullReportsBundle({
      startDate: dash.range.startDate,
      endDate: dash.range.endDate,
    });

    const dashTotalSales = dash.kpis.find((k) => k.id === "total-sales")!.rawValue;
    const reportDailyTotal = Number(
      reports.dailySales.reduce((s, d) => s + d.netSales, 0).toFixed(2)
    );

    expect(dashTotalSales).toBe(reportDailyTotal);
    expect(dashTotalSales).toBe(reports.profitLoss.netSalesIncludingTax);
    expect(dashTotalSales).toBeGreaterThan(0);
  });

  it("supports Indian regional formatting, GST CGST/SGST vs IGST split, amount in words, car-part fields, and vehicle-linked sales", async () => {
    expect(formatCurrency(125000)).toBe("₹1,25,000.00");
    expect(formatDateOnly("2026-04-15T10:30:00.000Z")).toBe("15/04/2026");
    expect(numberToIndianRupeesWords(125000)).toBe(
      "Rupees One Lakh Twenty Five Thousand Only"
    );

    const intraSplit = computeGstSplit(360, "Karnataka", "Karnataka");
    expect(intraSplit.taxType).toBe("intra");
    expect(intraSplit.cgst).toBe(180);
    expect(intraSplit.sgst).toBe(180);
    expect(intraSplit.igst).toBe(0);

    const interSplit = computeGstSplit(360, "Karnataka", "Maharashtra");
    expect(interSplit.taxType).toBe("inter");
    expect(interSplit.cgst).toBe(0);
    expect(interSplit.sgst).toBe(0);
    expect(interSplit.igst).toBe(360);

    await updateBusinessProfile({
      name: "Hubli Auto Spares & Accessories",
      gst_number: "29AABCH1234F1Z5",
      city: "Hubli",
      state: "Karnataka",
      state_code: "29",
      pincode: "580020",
      address: "PB Road, Unkal Cross",
      phone: "+91 98450 11223",
    });

    const cat = demoStore.getState().categories[0];
    const part = await createProduct({
      name: "Synthetic Engine Oil 5W-30",
      sku: "OIL-CASTROL-SWIFT-4L",
      category_id: cat.id,
      unit: "Litre",
      brand: "Castrol",
      compatible_model: "Maruti Swift / Baleno",
      part_number: "CAS-5W30-4L",
      hsn_code: "27101980",
      warranty_months: 12,
      purchase_price: 1400,
      selling_price: 2000,
      tax_rate: 18,
      current_stock: 15,
      reorder_level: 3,
      is_active: true,
    });

    const customer = await createCustomer({
      name: "Kiran Motors Hubli",
      phone: "9845122334",
      state: "Karnataka",
      gstin: "29AABCK9999K1Z2",
    });

    const sale = await createSale({
      customer_id: customer.id,
      payment_method: "bank_transfer",
      payment_status: "paid",
      customer_state: "Karnataka",
      customer_gstin: "29AABCK9999K1Z2",
      vehicle_number: "ka-25-ab-1234",
      items: [{ product_id: part.id, quantity: 2 }],
    });

    expect(sale.tax_type).toBe("intra");
    expect(sale.cgst_amount).toBe(360);
    expect(sale.sgst_amount).toBe(360);
    expect(sale.igst_amount).toBe(0);
    expect(sale.total_amount).toBe(4720);
    expect(sale.vehicle_number).toBe("KA-25-AB-1234");
    expect(sale.items[0].hsn_code).toBe("27101980");

    const updatedCust = demoStore
      .getState()
      .customers.find((c) => c.id === customer.id)!;
    expect(updatedCust.vehicle_number).toBe("KA-25-AB-1234");
    expect(demoStore.getState().business.name).toBe(
      "Hubli Auto Spares & Accessories"
    );
  });

  it("loads consistent Hubli car-parts presentation demo data with matching stock, GST split, 2.5L-3.5L sales, and reconciled Dashboard/Reports", async () => {
    demoStore.reset();
    const state = demoStore.getState();

    expect(state.business.name).toBe("AlphaStock");
    expect(state.business.city).toBe("Hubli");
    expect(state.business.state).toBe("Karnataka");
    expect(state.business.currency).toBe("INR");
    expect(state.users.map((u) => u.profile.full_name)).toEqual([
      "Mohammed Zaid",
      "Rehan",
      "Malik",
    ]);

    expect(state.suppliers).toHaveLength(4);
    expect(state.customers).toHaveLength(4);
    expect(state.customers.map((c) => c.vehicle_number)).toEqual([
      "KA-25-MA-1001",
      "KA-25-MB-2002",
      "KA-25-MC-3003",
      "KA-25-MD-4004",
    ]);

    expect(state.products).toHaveLength(16);
    for (const p of state.products) {
      expect(p.tax_rate).toBe(18);
      expect(p.current_stock).toBeGreaterThanOrEqual(0);
      const movSum = state.stockMovements
        .filter((m) => m.product_id === p.id)
        .reduce((s, m) => s + m.quantity_change, 0);
      expect(p.current_stock).toBe(movSum);
    }

    const p6 = state.products.find((p) => p.sku === "FLT-TOY-FOR-FUEL")!;
    const p9 = state.products.find((p) => p.sku === "BRK-AUD-A4-DISC")!;
    const p10 = state.products.find((p) => p.sku === "BRK-TOY-FOR-F")!;
    expect(p6.current_stock).toBeLessThanOrEqual(p6.reorder_level);
    expect(p10.current_stock).toBeLessThanOrEqual(p10.reorder_level);
    expect(p9.current_stock).toBe(4);
    expect(p9.reorder_level).toBe(3);

    expect(state.purchases).toHaveLength(8);
    expect(
      state.purchases.filter((p) => p.payment_status === "paid")
    ).toHaveLength(6);
    expect(
      state.purchases.filter((p) => p.payment_status !== "paid")
    ).toHaveLength(2);

    expect(state.sales).toHaveLength(28);
    expect(state.sales.filter((s) => s.is_cancelled)).toHaveLength(1);
    expect(state.saleReturns).toHaveLength(1);
    expect(
      state.sales.filter((s) => !s.is_cancelled && s.due_amount > 0)
    ).toHaveLength(2);

    for (const sale of state.sales) {
      expect(sale.tax_type).toBe("intra");
      expect(
        Number(((sale.cgst_amount ?? 0) + (sale.sgst_amount ?? 0)).toFixed(2))
      ).toBe(sale.tax_amount);
    }

    const lowNotifs = state.notifications.filter((n) => n.type === "low_stock");
    expect(lowNotifs.length).toBeGreaterThanOrEqual(2);
    expect(
      state.notifications.some((n) =>
        n.title.startsWith("Pending payment reminder")
      )
    ).toBe(true);

    const dash = await getDashboardAnalytics({ preset: "30d" });
    const reports = await getFullReportsBundle({
      startDate: dash.range.startDate,
      endDate: dash.range.endDate,
    });
    const dashTotalSales = dash.kpis.find(
      (k) => k.id === "total-sales"
    )!.rawValue;
    expect(dashTotalSales).toBeGreaterThanOrEqual(250_000);
    expect(dashTotalSales).toBeLessThanOrEqual(350_000);

    const reportDailyTotal = Number(
      reports.dailySales.reduce((s, d) => s + d.netSales, 0).toFixed(2)
    );
    expect(dashTotalSales).toBe(reportDailyTotal);
    expect(dashTotalSales).toBe(reports.profitLoss.netSalesIncludingTax);
  });
});
