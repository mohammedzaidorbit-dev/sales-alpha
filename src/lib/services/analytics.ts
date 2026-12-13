import { eachDayOfInterval, eachMonthOfInterval, format, parseISO, subDays, subMonths, differenceInCalendarDays } from "date-fns";
import type { DemoStoreState } from "@/lib/demo-data";
import type { ProductRow, SaleItemRow, SaleRow, UserRole } from "@/types/database";

export interface NetSaleItemMetrics {
  item: SaleItemRow;
  netQuantity: number;
  returnedQuantity: number;
  netRevenue: number;
  refundedAmount: number;
  netSubtotalExTax: number;
  netTax: number;
  cogs: number;
  grossProfit: number;
}

export interface NetSaleMetrics {
  sale: SaleRow;
  netTotal: number;
  refundTotal: number;
  netSubtotal: number;
  netTax: number;
  netDiscount: number;
  totalCogs: number;
  grossProfit: number;
  items: NetSaleItemMetrics[];
}

export interface DateRangeWindow {
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  prevStartDate: string;
  prevEndDate: string;
  daysSpan: number;
}

/**
 * Resolves a preset or custom date range plus an equal-length preceding period
 * anchored on `referenceDate` (defaults to today's YYYY-MM-DD).
 */
export function resolveComparisonDateRange(params: {
  preset: "today" | "7d" | "30d" | "month" | "custom";
  customStart?: string;
  customEnd?: string;
  referenceDate?: string;
}): DateRangeWindow {
  const refStr = params.referenceDate ?? new Date().toISOString().slice(0, 10);
  const refDate = parseISO(`${refStr}T00:00:00`);

  let start: Date;
  let end: Date;

  if (params.preset === "today") {
    start = refDate;
    end = refDate;
  } else if (params.preset === "7d") {
    start = subDays(refDate, 6);
    end = refDate;
  } else if (params.preset === "30d") {
    start = subDays(refDate, 29);
    end = refDate;
  } else if (params.preset === "month") {
    start = new Date(refDate.getFullYear(), refDate.getMonth(), 1);
    end = new Date(refDate.getFullYear(), refDate.getMonth() + 1, 0);
  } else {
    const rawStart = params.customStart || refStr;
    const rawEnd = params.customEnd || refStr;
    const s = parseISO(`${rawStart}T00:00:00`);
    const e = parseISO(`${rawEnd}T00:00:00`);
    start = s <= e ? s : e;
    end = s <= e ? e : s;
  }

  const daysSpan = Math.max(differenceInCalendarDays(end, start) + 1, 1);

  let prevStart: Date;
  let prevEnd: Date;
  if (params.preset === "month") {
    const prevMonth = subMonths(start, 1);
    prevStart = new Date(prevMonth.getFullYear(), prevMonth.getMonth(), 1);
    prevEnd = new Date(prevMonth.getFullYear(), prevMonth.getMonth() + 1, 0);
  } else {
    prevEnd = subDays(start, 1);
    prevStart = subDays(prevEnd, daysSpan - 1);
  }

  return {
    startDate: format(start, "yyyy-MM-dd"),
    endDate: format(end, "yyyy-MM-dd"),
    prevStartDate: format(prevStart, "yyyy-MM-dd"),
    prevEndDate: format(prevEnd, "yyyy-MM-dd"),
    daysSpan,
  };
}

/**
 * Computes net metrics for a single non-cancelled sale after deducting returns.
 * Shared across Dashboard and Reports so totals always match identically.
 */
export function computeNetSaleMetrics(
  sale: SaleRow,
  state: DemoStoreState,
  productById?: Map<string, ProductRow>
): NetSaleMetrics {
  const returnsForSale = state.saleReturns.filter((r) => r.sale_id === sale.id);
  const refundTotal = Number(
    returnsForSale.reduce((sum, r) => sum + r.total_refund, 0).toFixed(2)
  );
  const netTotal = Number(Math.max(sale.total_amount - refundTotal, 0).toFixed(2));
  const keptRatio = sale.total_amount > 0 ? netTotal / sale.total_amount : 0;

  const netSubtotal = Number((sale.subtotal * keptRatio).toFixed(2));
  const netTax = Number((sale.tax_amount * keptRatio).toFixed(2));
  const netDiscount = Number((sale.discount_amount * keptRatio).toFixed(2));

  const returnedQtyByItem = new Map<string, number>();
  const returnedRefundByItem = new Map<string, number>();
  for (const ret of returnsForSale) {
    for (const ri of ret.items) {
      returnedQtyByItem.set(
        ri.sale_item_id,
        (returnedQtyByItem.get(ri.sale_item_id) ?? 0) + ri.quantity
      );
      returnedRefundByItem.set(
        ri.sale_item_id,
        (returnedRefundByItem.get(ri.sale_item_id) ?? 0) + ri.refund_amount
      );
    }
  }

  const rawItems = state.saleItems.filter((item) => item.sale_id === sale.id);
  const prodLookup =
    productById ?? new Map(state.products.map((p) => [p.id, p]));

  const rawItemWeights = rawItems.map((item) => {
    const retQty = returnedQtyByItem.get(item.id) ?? 0;
    const retRefund = returnedRefundByItem.get(item.id) ?? 0;
    const netQuantity = Math.max(item.quantity - retQty, 0);
    const netLineTotal = Math.max(item.line_total - retRefund, 0);
    const lineFactor =
      item.line_total > 0 ? netLineTotal / item.line_total : 0;
    const grossLineExTax = Math.max(
      item.quantity * item.unit_price - item.discount_amount,
      0
    );
    const netSubtotalExTaxRaw = grossLineExTax * lineFactor;
    const prod = prodLookup.get(item.product_id);
    const unitCost = item.cost_price ?? prod?.purchase_price ?? 0;
    const cogs = unitCost * netQuantity;
    return {
      item,
      netQuantity,
      retQty,
      netLineTotal,
      retRefund,
      netSubtotalExTaxRaw,
      cogs,
    };
  });

  const sumLineExTax = rawItemWeights.reduce(
    (s, x) => s + x.netSubtotalExTaxRaw,
    0
  );

  // Allocate invoice-level net discount/roundoff proportionally so item profits reconcile cleanly with invoice profit.
  const invoiceNetExTax = Math.max(netTotal - netTax, 0);
  const adjustmentFactor =
    sumLineExTax > 0 ? invoiceNetExTax / sumLineExTax : 1;

  const items: NetSaleItemMetrics[] = rawItemWeights.map((w) => {
    const netSubtotalExTax = Number(
      (w.netSubtotalExTaxRaw * adjustmentFactor).toFixed(2)
    );
    const netTaxLine = Number(Math.max(w.netLineTotal - w.netSubtotalExTaxRaw, 0).toFixed(2));
    const cogs = Number(w.cogs.toFixed(2));
    const grossProfit = Number((netSubtotalExTax - cogs).toFixed(2));

    return {
      item: w.item,
      netQuantity: w.netQuantity,
      returnedQuantity: w.retQty,
      netRevenue: Number((w.netLineTotal * adjustmentFactor).toFixed(2)),
      refundedAmount: Number(w.retRefund.toFixed(2)),
      netSubtotalExTax,
      netTax: netTaxLine,
      cogs,
      grossProfit,
    };
  });

  const totalCogs = Number(
    items.reduce((sum, i) => sum + i.cogs, 0).toFixed(2)
  );
  const grossProfit = Number((invoiceNetExTax - totalCogs).toFixed(2));

  return {
    sale,
    netTotal,
    refundTotal,
    netSubtotal,
    netTax,
    netDiscount,
    totalCogs,
    grossProfit,
    items,
  };
}

export function filterNetSalesInRange(
  state: DemoStoreState,
  startDate: string,
  endDate: string,
  options?: { viewerRole?: UserRole; viewerUserId?: string }
): NetSaleMetrics[] {
  const productById = new Map(state.products.map((p) => [p.id, p]));
  const role = options?.viewerRole;
  const userId = options?.viewerUserId;

  return state.sales
    .filter((sale) => {
      if (sale.is_cancelled) return false;
      if (role === "cashier" && userId && sale.user_id !== userId) {
        return false;
      }
      const dateOnly = sale.sale_date.slice(0, 10);
      return (
        (!startDate || dateOnly >= startDate) &&
        (!endDate || dateOnly <= endDate)
      );
    })
    .map((sale) => computeNetSaleMetrics(sale, state, productById));
}

export function calcPercentageChange(
  current: number,
  previous: number
): { label: string; trend: "up" | "down" | "neutral" } {
  if (previous === 0) {
    if (current === 0) return { label: "0.0%", trend: "neutral" };
    return { label: "+100.0%", trend: "up" };
  }
  const pct = ((current - previous) / Math.abs(previous)) * 100;
  const sign = pct > 0 ? "+" : "";
  return {
    label: `${sign}${pct.toFixed(1)}%`,
    trend: pct > 0.05 ? "up" : pct < -0.05 ? "down" : "neutral",
  };
}

export function buildTrendBuckets(
  netSales: NetSaleMetrics[],
  startDate: string,
  endDate: string,
  daysSpan: number
): {
  granularity: "day" | "month";
  series: Array<{ dateKey: string; label: string; sales: number; bills: number }>;
} {
  const start = parseISO(`${startDate}T00:00:00`);
  const end = parseISO(`${endDate}T00:00:00`);

  if (daysSpan <= 45) {
    const days = eachDayOfInterval({ start, end });
    const bucketMap = new Map<string, { sales: number; bills: number }>();
    for (const ns of netSales) {
      const key = ns.sale.sale_date.slice(0, 10);
      const cur = bucketMap.get(key) ?? { sales: 0, bills: 0 };
      bucketMap.set(key, {
        sales: cur.sales + ns.netTotal,
        bills: cur.bills + 1,
      });
    }
    return {
      granularity: "day",
      series: days.map((d) => {
        const key = format(d, "yyyy-MM-dd");
        const vals = bucketMap.get(key) ?? { sales: 0, bills: 0 };
        return {
          dateKey: key,
          label: format(d, "MMM dd"),
          sales: Number(vals.sales.toFixed(2)),
          bills: vals.bills,
        };
      }),
    };
  }

  const months = eachMonthOfInterval({ start, end });
  const monthMap = new Map<string, { sales: number; bills: number }>();
  for (const ns of netSales) {
    const key = ns.sale.sale_date.slice(0, 7);
    const cur = monthMap.get(key) ?? { sales: 0, bills: 0 };
    monthMap.set(key, {
      sales: cur.sales + ns.netTotal,
      bills: cur.bills + 1,
    });
  }
  return {
    granularity: "month",
    series: months.map((m) => {
      const key = format(m, "yyyy-MM");
      const vals = monthMap.get(key) ?? { sales: 0, bills: 0 };
      return {
        dateKey: key,
        label: format(m, "MMM yy"),
        sales: Number(vals.sales.toFixed(2)),
        bills: vals.bills,
      };
    }),
  };
}
