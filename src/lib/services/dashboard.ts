import { format, parseISO, subDays } from "date-fns";
import { z } from "zod";
import {
  DEFAULT_WORKSPACE_SETTINGS,
  type DemoStoreState,
  type WorkspaceSettings,
} from "@/lib/demo-data";
import { demoStore } from "@/lib/demo-store";
import {
  buildTrendBuckets,
  calcPercentageChange,
  filterNetSalesInRange,
  resolveComparisonDateRange,
} from "@/lib/services/analytics";
import { reconcileLowStockAlerts } from "@/lib/services/notifications";
import { getProductStockStatus } from "@/lib/services/products";
import { hydrateSale, type SaleWithDetails } from "@/lib/services/sales";
import type {
  KpiMetric,
  LowStockAlertItem,
  MonthlySalesPoint,
  TopProductPoint,
} from "@/types";
import type { BusinessRow, UserRole } from "@/types/database";

export type DashboardDatePreset = "today" | "7d" | "30d" | "month" | "custom";

export interface DashboardKpiCard {
  id: string;
  label: string;
  value: string;
  rawValue: number;
  change: string;
  trend: "up" | "down" | "neutral";
  helperText: string;
  tone: "indigo" | "emerald" | "amber" | "rose";
}

export interface SalesVsPurchasesPoint {
  monthKey: string;
  monthLabel: string;
  sales: number;
  purchases: number;
}

export interface CategorySalesPoint {
  category: string;
  revenue: number;
  units: number;
  sharePct: number;
}

export interface PaymentMethodSplitPoint {
  method: string;
  label: string;
  revenue: number;
  bills: number;
  sharePct: number;
}

export interface HourlySalesPoint {
  hour: number;
  label: string;
  revenue: number;
  bills: number;
}

export interface SlowMovingProductItem {
  id: string;
  name: string;
  sku: string;
  category: string;
  currentStock: number;
  unit: string;
  stockValue: number | null;
  lastSoldDate: string | null;
}

export interface TopCustomerSpendItem {
  id: string;
  name: string;
  phone: string;
  billsCount: number;
  totalSpent: number;
  dueAmount: number;
}

export interface DashboardAnalyticsData {
  currency: string;
  role: UserRole;
  range: {
    startDate: string;
    endDate: string;
    prevStartDate: string;
    prevEndDate: string;
    daysSpan: number;
    granularity: "day" | "month";
  };
  kpis: DashboardKpiCard[];
  salesTrend: Array<{
    dateKey: string;
    label: string;
    sales: number;
    bills: number;
  }>;
  salesVsPurchases: SalesVsPurchasesPoint[];
  topProducts: Array<{
    id: string;
    name: string;
    sku: string;
    category: string;
    unitsSold: number;
    revenue: number;
  }>;
  categorySales: CategorySalesPoint[];
  paymentMethodSplit: PaymentMethodSplitPoint[];
  salesByHour: HourlySalesPoint[];
  lowStockAlerts: LowStockAlertItem[];
  recentSales: SaleWithDetails[];
  slowMovingProducts: SlowMovingProductItem[];
  topCustomers: TopCustomerSpendItem[];
}

export interface DashboardOverviewData {
  currency: string;
  kpis: KpiMetric[];
  monthlySales: MonthlySalesPoint[];
  topProducts: TopProductPoint[];
  lowStockAlerts: LowStockAlertItem[];
  recentSales: SaleWithDetails[];
}

export interface ReportSummaryData {
  currency: string;
  totalRevenue: number;
  totalTaxCollected: number;
  totalPurchasesCost: number;
  estimatedProfit: number;
  billsCount: number;
  averageBillValue: number;
  dailySeries: Array<{ date: string; revenue: number; bills: number }>;
  categoryBreakdown: Array<{ category: string; revenue: number; units: number }>;
  sales: SaleWithDetails[];
}

function formatMoney(amount: number, currency: string): string {
  const locale = currency === "INR" ? "en-IN" : "en-US";
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: currency || "INR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

/**
 * Full real-data dashboard analytics parameterized by date range and viewer role.
 * Future Supabase integration: move aggregation to RPC / Postgres materialized views.
 */
export async function getDashboardAnalytics(options?: {
  preset?: DashboardDatePreset;
  customStart?: string;
  customEnd?: string;
  viewerRole?: UserRole;
  viewerUserId?: string;
}): Promise<DashboardAnalyticsData> {
  const state = demoStore.getState();
  const activeUser = state.users.find((u) => u.id === state.activeUserId);
  const role: UserRole =
    options?.viewerRole ?? activeUser?.profile.role ?? "owner";
  const userId = options?.viewerUserId ?? state.activeUserId;
  const isCashier = role === "cashier";
  const currency = state.business.currency || "INR";

  const preset = options?.preset ?? "month";
  const rangeWindow = resolveComparisonDateRange({
    preset,
    customStart: options?.customStart,
    customEnd: options?.customEnd,
  });

  const currentSales = filterNetSalesInRange(
    state,
    rangeWindow.startDate,
    rangeWindow.endDate,
    { viewerRole: role, viewerUserId: userId }
  );
  const previousSales = filterNetSalesInRange(
    state,
    rangeWindow.prevStartDate,
    rangeWindow.prevEndDate,
    { viewerRole: role, viewerUserId: userId }
  );

  // 1. Revenue, bills, average bill value, gross profit (all from real data, returns deducted)
  const totalSales = Number(
    currentSales.reduce((s, x) => s + x.netTotal, 0).toFixed(2)
  );
  const prevTotalSales = Number(
    previousSales.reduce((s, x) => s + x.netTotal, 0).toFixed(2)
  );

  const billsCount = currentSales.length;
  const prevBillsCount = previousSales.length;

  const avgBillValue =
    billsCount > 0 ? Number((totalSales / billsCount).toFixed(2)) : 0;
  const prevAvgBillValue =
    prevBillsCount > 0
      ? Number((prevTotalSales / prevBillsCount).toFixed(2))
      : 0;

  const grossProfit = Number(
    currentSales.reduce((s, x) => s + x.grossProfit, 0).toFixed(2)
  );
  const prevGrossProfit = Number(
    previousSales.reduce((s, x) => s + x.grossProfit, 0).toFixed(2)
  );

  const salesDelta = calcPercentageChange(totalSales, prevTotalSales);
  const billsDelta = calcPercentageChange(billsCount, prevBillsCount);
  const avgDelta = calcPercentageChange(avgBillValue, prevAvgBillValue);
  const profitDelta = calcPercentageChange(grossProfit, prevGrossProfit);

  // 2. Inventory & Dues KPIs
  const activeProducts = state.products.filter((p) => p.is_active);
  const lowStockProducts = activeProducts
    .filter((p) => {
      const th = p.reorder_level ?? state.settings.defaultReorderLevel;
      return p.current_stock > 0 && p.current_stock <= th;
    })
    .sort((a, b) => a.current_stock - b.current_stock);
  const outOfStockProducts = activeProducts.filter((p) => p.current_stock <= 0);

  const allScopedActiveSales = state.sales.filter((s) => {
    if (s.is_cancelled) return false;
    if (isCashier && s.user_id !== userId) return false;
    return true;
  });
  const pendingCustomerDues = Number(
    allScopedActiveSales.reduce((sum, s) => sum + s.due_amount, 0).toFixed(2)
  );
  const customerDueBills = allScopedActiveSales.filter(
    (s) => s.due_amount > 0
  ).length;

  const activePurchases = state.purchases.filter((p) => !p.is_cancelled);
  const pendingSupplierDues = Number(
    activePurchases.reduce((sum, p) => sum + p.due_amount, 0).toFixed(2)
  );
  const supplierDueOrders = activePurchases.filter(
    (p) => p.due_amount > 0
  ).length;

  const kpis: DashboardKpiCard[] = [
    {
      id: "total-sales",
      label: isCashier ? "My Total Sales" : "Total Sales",
      value: formatMoney(totalSales, currency),
      rawValue: totalSales,
      change: salesDelta.label,
      trend: salesDelta.trend,
      helperText: `vs prev (${formatMoney(prevTotalSales, currency)})`,
      tone: "indigo",
    },
    {
      id: "bills-count",
      label: isCashier ? "My Bills" : "Number of Bills",
      value: String(billsCount),
      rawValue: billsCount,
      change: billsDelta.label,
      trend: billsDelta.trend,
      helperText: `prev period: ${prevBillsCount} bills`,
      tone: "emerald",
    },
    {
      id: "avg-bill",
      label: "Average Bill Value",
      value: formatMoney(avgBillValue, currency),
      rawValue: avgBillValue,
      change: avgDelta.label,
      trend: avgDelta.trend,
      helperText: `prev avg: ${formatMoney(prevAvgBillValue, currency)}`,
      tone: "indigo",
    },
    ...(!isCashier
      ? [
          {
            id: "gross-profit",
            label: "Gross Profit Estimate",
            value: formatMoney(grossProfit, currency),
            rawValue: grossProfit,
            change: profitDelta.label,
            trend: profitDelta.trend,
            helperText:
              totalSales > 0
                ? `${((grossProfit / Math.max(totalSales, 1)) * 100).toFixed(1)}% net margin`
                : "Cost at time of sale",
            tone: grossProfit >= 0 ? ("emerald" as const) : ("rose" as const),
          },
        ]
      : []),
    {
      id: "total-products",
      label: "Total Products",
      value: String(activeProducts.length),
      rawValue: activeProducts.length,
      change: `${state.categories.length} categories`,
      trend: "neutral",
      helperText: `${state.products.length} total SKUs in catalog`,
      tone: "indigo",
    },
    {
      id: "low-stock",
      label: "Low-Stock Items",
      value: String(lowStockProducts.length),
      rawValue: lowStockProducts.length,
      change: lowStockProducts.length > 0 ? "Needs reorder" : "Healthy",
      trend: lowStockProducts.length > 0 ? "down" : "up",
      helperText: "Stock > 0 and ≤ reorder level",
      tone: "amber",
    },
    {
      id: "out-of-stock",
      label: "Out-of-Stock Items",
      value: String(outOfStockProducts.length),
      rawValue: outOfStockProducts.length,
      change: outOfStockProducts.length > 0 ? "Urgent" : "0 empty",
      trend: outOfStockProducts.length > 0 ? "down" : "up",
      helperText: "Zero available stock",
      tone: "rose",
    },
    {
      id: "customer-dues",
      label: "Pending Customer Dues",
      value: formatMoney(pendingCustomerDues, currency),
      rawValue: pendingCustomerDues,
      change: `${customerDueBills} bills`,
      trend: pendingCustomerDues > 0 ? "down" : "neutral",
      helperText: "Open customer receivables",
      tone: "amber",
    },
    ...(!isCashier
      ? [
          {
            id: "supplier-dues",
            label: "Pending Supplier Dues",
            value: formatMoney(pendingSupplierDues, currency),
            rawValue: pendingSupplierDues,
            change: `${supplierDueOrders} POs`,
            trend: pendingSupplierDues > 0 ? ("down" as const) : ("neutral" as const),
            helperText: "Open supplier payables",
            tone: "rose" as const,
          },
        ]
      : []),
  ];

  // 3. Trend chart
  const trendResult = buildTrendBuckets(
    currentSales,
    rangeWindow.startDate,
    rangeWindow.endDate,
    rangeWindow.daysSpan
  );

  // 4. Sales vs Purchases by month (all real records)
  const monthMap = new Map<string, { sales: number; purchases: number }>();
  for (const s of state.sales) {
    if (s.is_cancelled) continue;
    if (isCashier && s.user_id !== userId) continue;
    const key = s.sale_date.slice(0, 7);
    const ns = filterNetSalesInRange(state, `${key}-01`, `${key}-31`, {
      viewerRole: role,
      viewerUserId: userId,
    });
    if (!monthMap.has(key)) {
      const mTotal = ns.reduce((acc, x) => acc + x.netTotal, 0);
      monthMap.set(key, { sales: Number(mTotal.toFixed(2)), purchases: 0 });
    }
  }
  if (!isCashier) {
    for (const pur of activePurchases) {
      const key = pur.purchase_date.slice(0, 7);
      const cur = monthMap.get(key) ?? { sales: 0, purchases: 0 };
      monthMap.set(key, {
        sales: cur.sales,
        purchases: Number((cur.purchases + pur.total_amount).toFixed(2)),
      });
    }
  }
  const salesVsPurchases: SalesVsPurchasesPoint[] = Array.from(
    monthMap.entries()
  )
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([monthKey, vals]) => ({
      monthKey,
      monthLabel: format(parseISO(`${monthKey}-01T00:00:00`), "MMM yyyy"),
      sales: vals.sales,
      purchases: vals.purchases,
    }));

  // 5. Top 10 best-selling products + Category-wise sales
  const productTotals = new Map<
    string,
    { units: number; revenue: number; name: string }
  >();
  const categoryTotals = new Map<
    string,
    { revenue: number; units: number }
  >();

  for (const ns of currentSales) {
    for (const line of ns.items) {
      if (line.netQuantity <= 0 && line.netRevenue <= 0) continue;
      const prod = state.products.find((p) => p.id === line.item.product_id);
      const prev = productTotals.get(line.item.product_id) ?? {
        units: 0,
        revenue: 0,
        name: prod?.name ?? line.item.product_name,
      };
      productTotals.set(line.item.product_id, {
        units: prev.units + line.netQuantity,
        revenue: prev.revenue + line.netRevenue,
        name: prev.name,
      });

      const cat = state.categories.find((c) => c.id === prod?.category_id);
      const catName = cat?.name ?? "Uncategorized";
      const prevCat = categoryTotals.get(catName) ?? { revenue: 0, units: 0 };
      categoryTotals.set(catName, {
        revenue: prevCat.revenue + line.netRevenue,
        units: prevCat.units + line.netQuantity,
      });
    }
  }

  const topProducts = Array.from(productTotals.entries())
    .map(([id, vals]) => {
      const prod = state.products.find((p) => p.id === id);
      const cat = state.categories.find((c) => c.id === prod?.category_id);
      return {
        id,
        name: vals.name,
        sku: prod?.sku ?? "—",
        category: cat?.name ?? "General",
        unitsSold: vals.units,
        revenue: Number(vals.revenue.toFixed(2)),
      };
    })
    .filter((p) => p.unitsSold > 0)
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 10);

  const totalCatRevenue = Array.from(categoryTotals.values()).reduce(
    (s, c) => s + c.revenue,
    0
  );
  const categorySales: CategorySalesPoint[] = Array.from(
    categoryTotals.entries()
  )
    .map(([category, vals]) => ({
      category,
      revenue: Number(vals.revenue.toFixed(2)),
      units: vals.units,
      sharePct:
        totalCatRevenue > 0
          ? Number(((vals.revenue / totalCatRevenue) * 100).toFixed(1))
          : 0,
    }))
    .sort((a, b) => b.revenue - a.revenue);

  // 6. Payment method split
  const methodLabels: Record<string, string> = {
    cash: "Cash",
    upi: "UPI",
    card: "Card",
    bank_transfer: "Bank Transfer",
    credit: "Credit",
  };
  const methodMap = new Map<string, { revenue: number; bills: number }>();
  for (const ns of currentSales) {
    const key = ns.sale.payment_method;
    const cur = methodMap.get(key) ?? { revenue: 0, bills: 0 };
    methodMap.set(key, {
      revenue: cur.revenue + ns.netTotal,
      bills: cur.bills + 1,
    });
  }
  const paymentMethodSplit: PaymentMethodSplitPoint[] = Array.from(
    methodMap.entries()
  )
    .map(([method, vals]) => ({
      method,
      label: methodLabels[method] ?? method.toUpperCase(),
      revenue: Number(vals.revenue.toFixed(2)),
      bills: vals.bills,
      sharePct:
        totalSales > 0
          ? Number(((vals.revenue / totalSales) * 100).toFixed(1))
          : 0,
    }))
    .sort((a, b) => b.revenue - a.revenue);

  // 7. Sales by hour of day (peak hours)
  const hourBuckets = Array.from({ length: 24 }, (_, hour) => ({
    hour,
    label: `${String(hour).padStart(2, "0")}:00`,
    revenue: 0,
    bills: 0,
  }));
  for (const ns of currentSales) {
    const h = new Date(ns.sale.sale_date).getHours();
    if (hourBuckets[h]) {
      hourBuckets[h].revenue = Number(
        (hourBuckets[h].revenue + ns.netTotal).toFixed(2)
      );
      hourBuckets[h].bills += 1;
    }
  }
  const salesByHour = hourBuckets.filter(
    (b) => b.bills > 0 || (b.hour >= 9 && b.hour <= 21)
  );

  // 8. Low-stock alerts (out of stock first, then lowest stock)
  const lowStockAlerts: LowStockAlertItem[] = [
    ...outOfStockProducts,
    ...lowStockProducts,
  ].map((p) => {
    const category = state.categories.find((c) => c.id === p.category_id);
    const supplier = state.suppliers.find((s) => s.id === p.supplier_id);
    return {
      id: p.id,
      name: p.name,
      sku: p.sku,
      category: category?.name ?? "General",
      currentStock: p.current_stock,
      reorderLevel: p.reorder_level,
      unit: p.unit,
      supplierName: supplier?.name ?? "Unassigned",
      status: getProductStockStatus(p),
    };
  });

  // 9. Recent bills (last 10)
  const recentSales = [...state.sales]
    .filter((s) => !isCashier || s.user_id === userId)
    .sort(
      (a, b) =>
        new Date(b.sale_date).getTime() - new Date(a.sale_date).getTime()
    )
    .slice(0, 10)
    .map(hydrateSale);

  // 10. Slow-moving products (no active sales in last 30 days from range endDate)
  const windowEnd = parseISO(`${rangeWindow.endDate}T00:00:00`);
  const thirtyDaysStart = format(subDays(windowEnd, 29), "yyyy-MM-dd");
  const soldLast30 = new Set<string>();
  for (const s of state.sales) {
    if (s.is_cancelled) continue;
    const d = s.sale_date.slice(0, 10);
    if (d >= thirtyDaysStart && d <= rangeWindow.endDate) {
      const ns = filterNetSalesInRange(state, d, d).find(
        (x) => x.sale.id === s.id
      );
      if (ns) {
        for (const item of ns.items) {
          if (item.netQuantity > 0) soldLast30.add(item.item.product_id);
        }
      }
    }
  }

  const lastSaleDateByProduct = new Map<string, string>();
  for (const s of state.sales) {
    if (s.is_cancelled) continue;
    const d = s.sale_date.slice(0, 10);
    for (const si of state.saleItems.filter((i) => i.sale_id === s.id)) {
      const prevD = lastSaleDateByProduct.get(si.product_id);
      if (!prevD || d > prevD) lastSaleDateByProduct.set(si.product_id, d);
    }
  }

  const slowMovingProducts: SlowMovingProductItem[] = activeProducts
    .filter((p) => !soldLast30.has(p.id))
    .map((p) => {
      const cat = state.categories.find((c) => c.id === p.category_id);
      return {
        id: p.id,
        name: p.name,
        sku: p.sku,
        category: cat?.name ?? "General",
        currentStock: p.current_stock,
        unit: p.unit,
        stockValue: isCashier
          ? null
          : Number((p.current_stock * p.purchase_price).toFixed(2)),
        lastSoldDate: lastSaleDateByProduct.get(p.id) ?? null,
      };
    })
    .sort((a, b) => (b.stockValue ?? b.currentStock) - (a.stockValue ?? a.currentStock));

  // 11. Top customers by spend in selected range
  const customerSpendMap = new Map<
    string,
    { name: string; phone: string; billsCount: number; totalSpent: number; dueAmount: number }
  >();
  for (const ns of currentSales) {
    const custId = ns.sale.customer_id ?? "walk-in";
    const cust = state.customers.find((c) => c.id === custId);
    const cur = customerSpendMap.get(custId) ?? {
      name: cust?.name ?? "Walk-in Customers",
      phone: cust?.phone ?? "Counter sales",
      billsCount: 0,
      totalSpent: 0,
      dueAmount: 0,
    };
    customerSpendMap.set(custId, {
      ...cur,
      billsCount: cur.billsCount + 1,
      totalSpent: cur.totalSpent + ns.netTotal,
      dueAmount: cur.dueAmount + ns.sale.due_amount,
    });
  }
  const topCustomers: TopCustomerSpendItem[] = Array.from(
    customerSpendMap.entries()
  )
    .map(([id, vals]) => ({
      id,
      name: vals.name,
      phone: vals.phone,
      billsCount: vals.billsCount,
      totalSpent: Number(vals.totalSpent.toFixed(2)),
      dueAmount: Number(vals.dueAmount.toFixed(2)),
    }))
    .sort((a, b) => b.totalSpent - a.totalSpent)
    .slice(0, 6);

  return {
    currency,
    role,
    range: {
      ...rangeWindow,
      granularity: trendResult.granularity,
    },
    kpis,
    salesTrend: trendResult.series,
    salesVsPurchases,
    topProducts,
    categorySales,
    paymentMethodSplit,
    salesByHour,
    lowStockAlerts,
    recentSales,
    slowMovingProducts,
    topCustomers,
  };
}

/**
 * Legacy helper retained for backward compatibility with callers expecting DashboardOverviewData.
 */
export async function getDashboardOverview(): Promise<DashboardOverviewData> {
  const full = await getDashboardAnalytics({ preset: "month" });
  return {
    currency: full.currency,
    kpis: full.kpis.slice(0, 4).map((k) => ({
      id: k.id,
      label: k.label,
      value: k.value,
      change: k.change,
      trend: k.trend,
      helperText: k.helperText,
      tone: k.tone,
    })),
    monthlySales: full.salesVsPurchases.map((m) => ({
      month: m.monthLabel,
      sales: m.sales,
      target: Math.round(m.sales * 1.1),
      bills: 0,
    })),
    topProducts: full.topProducts.slice(0, 5),
    lowStockAlerts: full.lowStockAlerts,
    recentSales: full.recentSales,
  };
}

export async function getSalesReportData(
  startDate: string,
  endDate: string
): Promise<ReportSummaryData> {
  const state = demoStore.getState();
  const currency = state.business.currency || "INR";
  const netSales = filterNetSalesInRange(state, startDate, endDate);

  const detailedSales: SaleWithDetails[] = netSales
    .map((ns) => hydrateSale(ns.sale))
    .sort(
      (a, b) =>
        new Date(b.sale_date).getTime() - new Date(a.sale_date).getTime()
    );

  const totalRevenue = netSales.reduce((s, x) => s + x.netTotal, 0);
  const totalTaxCollected = netSales.reduce((s, x) => s + x.netTax, 0);
  const cogs = netSales.reduce((s, x) => s + x.totalCogs, 0);
  const estimatedProfit = netSales.reduce((s, x) => s + x.grossProfit, 0);

  const totalPurchasesCost = state.purchases
    .filter(
      (pur) =>
        !pur.is_cancelled &&
        (!startDate || pur.purchase_date >= startDate) &&
        (!endDate || pur.purchase_date <= endDate)
    )
    .reduce((sum, p) => sum + p.total_amount, 0);

  const dailyMap = new Map<string, { revenue: number; bills: number }>();
  const categoryMap = new Map<string, { revenue: number; units: number }>();

  for (const ns of netSales) {
    const day = ns.sale.sale_date.slice(0, 10);
    const cur = dailyMap.get(day) ?? { revenue: 0, bills: 0 };
    dailyMap.set(day, {
      revenue: cur.revenue + ns.netTotal,
      bills: cur.bills + 1,
    });

    for (const item of ns.items) {
      const prod = state.products.find((p) => p.id === item.item.product_id);
      const cat = state.categories.find((c) => c.id === prod?.category_id);
      const catName = cat?.name ?? "Uncategorized";
      const prevCat = categoryMap.get(catName) ?? { revenue: 0, units: 0 };
      categoryMap.set(catName, {
        revenue: prevCat.revenue + item.netRevenue,
        units: prevCat.units + item.netQuantity,
      });
    }
  }

  return {
    currency,
    totalRevenue: Number(totalRevenue.toFixed(2)),
    totalTaxCollected: Number(totalTaxCollected.toFixed(2)),
    totalPurchasesCost: Number(totalPurchasesCost.toFixed(2)),
    estimatedProfit: Number((estimatedProfit || totalRevenue - totalTaxCollected - cogs).toFixed(2)),
    billsCount: detailedSales.length,
    averageBillValue:
      detailedSales.length > 0
        ? Number((totalRevenue / detailedSales.length).toFixed(2))
        : 0,
    dailySeries: Array.from(dailyMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, vals]) => ({
        date,
        revenue: Number(vals.revenue.toFixed(2)),
        bills: vals.bills,
      })),
    categoryBreakdown: Array.from(categoryMap.entries())
      .map(([category, vals]) => ({
        category,
        revenue: Number(vals.revenue.toFixed(2)),
        units: vals.units,
      }))
      .sort((a, b) => b.revenue - a.revenue),
    sales: detailedSales,
  };
}

export async function getBusinessProfile(): Promise<BusinessRow> {
  return demoStore.getState().business;
}

export async function updateBusinessProfile(
  updates: Partial<
    Pick<
      BusinessRow,
      | "name"
      | "owner_name"
      | "phone"
      | "email"
      | "address"
      | "city"
      | "state"
      | "state_code"
      | "pincode"
      | "gst_number"
      | "logo_url"
      | "currency"
    >
  >
): Promise<BusinessRow> {
  let updated: BusinessRow | null = null;
  demoStore.setState((prev) => {
    updated = {
      ...prev.business,
      ...updates,
      updated_at: new Date().toISOString(),
    };
    return {
      ...prev,
      business: updated,
    };
  });
  return updated!;
}

export async function getWorkspaceSettings(): Promise<WorkspaceSettings> {
  return demoStore.getState().settings;
}

export async function updateWorkspaceSettings(
  updates: Partial<WorkspaceSettings>
): Promise<WorkspaceSettings> {
  let updated: WorkspaceSettings | null = null;
  demoStore.setState((prev) => {
    updated = {
      ...prev.settings,
      ...updates,
    };

    const reconciled = reconcileLowStockAlerts({
      prevNotifications: prev.notifications,
      prevActiveAlerts: prev.activeLowStockAlerts,
      nextProducts: prev.products,
      settings: updated,
    });

    return {
      ...prev,
      settings: updated,
      notifications: reconciled.notifications,
      activeLowStockAlerts: reconciled.activeLowStockAlerts,
    };
  });
  return updated!;
}

export async function getDemoUsersList() {
  const { users, activeUserId } = demoStore.getState();
  return { users, activeUserId };
}

export function switchDemoUserRole(role: UserRole): void {
  demoStore.setState((prev) => {
    const match = prev.users.find((u) => u.profile.role === role);
    if (!match) return prev;
    return {
      ...prev,
      activeUserId: match.id,
    };
  });
}

export function resetDemoWorkspace(): void {
  demoStore.resetBlank();
}

export function loadSampleDemoData(): void {
  demoStore.reset();
}

export function exportDemoBackupJson(): string {
  return JSON.stringify(demoStore.getState(), null, 2);
}

const backupSchema = z.object({
  business: z.object({
    id: z.string(),
    name: z.string().min(1),
    currency: z.string().min(1),
  }).passthrough(),
  users: z.array(z.any()).min(1),
  activeUserId: z.string().min(1),
  categories: z.array(z.any()),
  suppliers: z.array(z.any()),
  products: z.array(z.any()),
  customers: z.array(z.any()),
  purchases: z.array(z.any()),
  purchaseItems: z.array(z.any()),
  sales: z.array(z.any()),
  saleItems: z.array(z.any()),
  stockMovements: z.array(z.any()),
  notifications: z.array(z.any()),
});

export async function importDemoBackupJson(jsonText: string): Promise<void> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    throw new Error("Invalid JSON file. Please choose a valid AlphaStock backup.");
  }

  const check = backupSchema.safeParse(parsed);
  if (!check.success) {
    throw new Error(
      "Backup structure is invalid or missing required AlphaStock tables."
    );
  }

  const raw = parsed as Partial<DemoStoreState>;
  const current = demoStore.getState();
  demoStore.replaceAll({
    ...current,
    ...(raw as DemoStoreState),
    heldBills: Array.isArray(raw.heldBills) ? raw.heldBills : [],
    saleReturns: Array.isArray(raw.saleReturns) ? raw.saleReturns : [],
    settings: {
      ...DEFAULT_WORKSPACE_SETTINGS,
      ...(raw.settings ?? {}),
    },
    activeLowStockAlerts:
      raw.activeLowStockAlerts && typeof raw.activeLowStockAlerts === "object"
        ? raw.activeLowStockAlerts
        : {},
  });
}
