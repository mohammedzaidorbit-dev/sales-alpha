"use client";
import { adminPath } from "@/lib/constants";

import * as React from "react";
import Link from "next/link";
import toast from "react-hot-toast";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Download, PackagePlus, Printer } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  LoadingSkeleton,
} from "@/components/ui";
import { PageHeader } from "@/components/shared/page-header";
import { LowStockBadge } from "@/components/products/low-stock-badge";
import { ReportFilters } from "@/components/reports/report-filters";
import {
  SummaryCards,
  type SummaryCardItem,
} from "@/components/reports/summary-cards";
import {
  ReportTable,
  exportRowsToCsv,
  type ReportColumn,
} from "@/components/reports/report-table";
import { useHasMounted } from "@/hooks/use-has-mounted";
import { useDemoStoreVersion } from "@/lib/demo-store";
import { resolveComparisonDateRange } from "@/lib/services/analytics";
import { listCategories } from "@/lib/services/categories";
import { listSuppliers } from "@/lib/services/suppliers";
import {
  getFullReportsBundle,
  type FullReportsBundle,
  type ReportTabId,
} from "@/lib/services/reports";
import { cn, formatCurrency, formatDateTime } from "@/lib/utils";
import type { CategoryRow, SupplierRow } from "@/types/database";

const REPORT_TABS: Array<{ id: ReportTabId; label: string }> = [
  { id: "daily_sales", label: "Daily Sales" },
  { id: "monthly_sales", label: "Monthly Sales" },
  { id: "product_sales", label: "Product Sales" },
  { id: "category_sales", label: "Category Sales" },
  { id: "customer_sales", label: "Customer Sales" },
  { id: "cashier_sales", label: "Cashier Sales" },
  { id: "payment_methods", label: "Payment Methods" },
  { id: "purchases", label: "Purchases" },
  { id: "profit_loss", label: "Profit & Loss" },
  { id: "stock_valuation", label: "Stock Valuation" },
  { id: "low_stock", label: "Low & Out Stock" },
  { id: "stock_movements", label: "Stock Movements" },
  { id: "dues", label: "Receivables & Payables" },
  { id: "tax_summary", label: "Tax Summary" },
];

export function ReportsWorkspace() {
  const mounted = useHasMounted();
  const storeVersion = useDemoStoreVersion();

  const initialWindow = React.useMemo(
    () => resolveComparisonDateRange({ preset: "month" }),
    []
  );

  const [activeTab, setActiveTab] = React.useState<ReportTabId>("daily_sales");
  const [startDate, setStartDate] = React.useState(initialWindow.startDate);
  const [endDate, setEndDate] = React.useState(initialWindow.endDate);
  const [categoryId, setCategoryId] = React.useState("all");
  const [supplierId, setSupplierId] = React.useState("all");
  const [paymentMethod, setPaymentMethod] = React.useState("all");
  const [movementType, setMovementType] = React.useState("all");
  const [duesType, setDuesType] = React.useState<
    "all" | "receivables" | "payables"
  >("all");
  const [tableSearch, setTableSearch] = React.useState("");

  const [categories, setCategories] = React.useState<CategoryRow[]>([]);
  const [suppliers, setSuppliers] = React.useState<SupplierRow[]>([]);
  const [bundle, setBundle] = React.useState<FullReportsBundle | null>(null);
  const [loadError, setLoadError] = React.useState<string | null>(null);

  React.useEffect(() => {
    let active = true;
    Promise.all([
      listCategories(),
      listSuppliers(),
      getFullReportsBundle({
        startDate,
        endDate,
        categoryId,
        supplierId,
        paymentMethod,
        movementType,
        duesType,
      }),
    ])
      .then(([cats, sups, reportData]) => {
        if (!active) return;
        setCategories(cats);
        setSuppliers(sups);
        setBundle(reportData);
        setLoadError(null);
      })
      .catch((err) => {
        if (active) {
          setLoadError(
            err instanceof Error ? err.message : "Failed to load report data."
          );
        }
      });

    return () => {
      active = false;
    };
  }, [
    startDate,
    endDate,
    categoryId,
    supplierId,
    paymentMethod,
    movementType,
    duesType,
    storeVersion,
  ]);

  const applyPreset = (preset: "today" | "7d" | "30d" | "month" | "all") => {
    if (preset === "all") {
      setStartDate("2026-01-01");
      setEndDate(new Date().toISOString().slice(0, 10));
      return;
    }
    const w = resolveComparisonDateRange({ preset });
    setStartDate(w.startDate);
    setEndDate(w.endDate);
  };

  // Build active report presentation cleanly so CSV export matches filtered data identically
  const activeReportView = React.useMemo(() => {
    if (!bundle) return null;
    const c = bundle.currency;
    const q = tableSearch.trim().toLowerCase();

    const makeResult = <T,>(spec: {
      title: string;
      csvName: string;
      summary: SummaryCardItem[];
      rows: T[];
      columns: ReportColumn<T>[];
      searchPlaceholder?: string;
      searchFilter?: (row: T, query: string) => boolean;
      chartTitle?: string;
      chartData?: Array<Record<string, string | number>>;
      chartKey?: string;
      chartValueKey?: string;
      chartColor?: string;
    }) => {
      const filteredRows =
        q && spec.searchFilter
          ? spec.rows.filter((r) => spec.searchFilter!(r, q))
          : spec.rows;
      return {
        ...spec,
        filteredRows,
        exportCsv: () => {
          if (filteredRows.length === 0) {
            toast.error("No rows available to export for the current filters.");
            return;
          }
          exportRowsToCsv(spec.csvName, filteredRows, spec.columns);
          toast.success(`Exported ${filteredRows.length} row(s) to CSV`);
        },
      };
    };

    switch (activeTab) {
      case "daily_sales": {
        const totalNet = bundle.dailySales.reduce((s, x) => s + x.netSales, 0);
        const totalBills = bundle.dailySales.reduce((s, x) => s + x.bills, 0);
        const totalTax = bundle.dailySales.reduce((s, x) => s + x.tax, 0);
        const totalDue = bundle.dailySales.reduce((s, x) => s + x.due, 0);
        return makeResult({
          title: "Daily Sales Report",
          csvName: `alphastock-daily-sales-${startDate}-to-${endDate}.csv`,
          summary: [
            {
              label: "Total Sales",
              value: formatCurrency(totalNet, c),
              helper: "Cancelled excluded, returns deducted",
              tone: "indigo",
            },
            { label: "Total Bills", value: String(totalBills), tone: "emerald" },
            { label: "Tax Collected", value: formatCurrency(totalTax, c) },
            {
              label: "Open Dues",
              value: formatCurrency(totalDue, c),
              tone: totalDue > 0 ? "amber" : "default",
            },
          ],
          chartTitle: "Daily Net Sales Trend",
          chartData: [...bundle.dailySales]
            .reverse()
            .map((d) => ({ name: d.date, value: d.netSales })),
          chartKey: "name",
          chartValueKey: "value",
          chartColor: "#4f46e5",
          rows: bundle.dailySales,
          searchPlaceholder: "Search date...",
          searchFilter: (r, query) => r.date.includes(query),
          columns: [
            { key: "date", header: "Date", csvValue: (r) => r.date, render: (r) => <span className="font-medium">{r.date}</span> },
            { key: "bills", header: "Bills", align: "right", csvValue: (r) => r.bills, render: (r) => r.bills },
            { key: "subtotal", header: "Subtotal", align: "right", csvValue: (r) => r.subtotal.toFixed(2), render: (r) => formatCurrency(r.subtotal, c) },
            { key: "discounts", header: "Discounts", align: "right", csvValue: (r) => r.discounts.toFixed(2), render: (r) => formatCurrency(r.discounts, c) },
            { key: "returns", header: "Returns", align: "right", csvValue: (r) => r.returns.toFixed(2), render: (r) => <span className={r.returns > 0 ? "text-rose-600" : "text-slate-400"}>{formatCurrency(r.returns, c)}</span> },
            { key: "tax", header: "Tax", align: "right", csvValue: (r) => r.tax.toFixed(2), render: (r) => formatCurrency(r.tax, c) },
            { key: "netSales", header: "Net Sales", align: "right", csvValue: (r) => r.netSales.toFixed(2), render: (r) => <span className="font-semibold text-indigo-600 dark:text-indigo-400">{formatCurrency(r.netSales, c)}</span> },
            { key: "paid", header: "Paid", align: "right", csvValue: (r) => r.paid.toFixed(2), render: (r) => formatCurrency(r.paid, c) },
            { key: "due", header: "Due", align: "right", csvValue: (r) => r.due.toFixed(2), render: (r) => formatCurrency(r.due, c) },
          ],
        });
      }

      case "monthly_sales": {
        const totalNet = bundle.monthlySales.reduce((s, x) => s + x.netSales, 0);
        const totalProfit = bundle.monthlySales.reduce((s, x) => s + x.grossProfit, 0);
        const totalBills = bundle.monthlySales.reduce((s, x) => s + x.bills, 0);
        const totalCogs = bundle.monthlySales.reduce((s, x) => s + x.cogs, 0);
        return makeResult({
          title: "Monthly Sales Report",
          csvName: `alphastock-monthly-sales-${startDate}-to-${endDate}.csv`,
          summary: [
            { label: "Total Net Sales", value: formatCurrency(totalNet, c), tone: "indigo" },
            { label: "Gross Profit", value: formatCurrency(totalProfit, c), tone: "emerald" },
            { label: "Cost of Goods", value: formatCurrency(totalCogs, c) },
            { label: "Total Bills", value: String(totalBills) },
          ],
          chartTitle: "Monthly Net Sales",
          chartData: bundle.monthlySales.map((m) => ({
            name: m.monthLabel,
            value: m.netSales,
          })),
          chartKey: "name",
          chartValueKey: "value",
          chartColor: "#4f46e5",
          rows: bundle.monthlySales,
          searchPlaceholder: "Search month...",
          searchFilter: (r, query) =>
            r.monthLabel.toLowerCase().includes(query) || r.monthKey.includes(query),
          columns: [
            { key: "month", header: "Month", csvValue: (r) => r.monthLabel, render: (r) => <span className="font-medium">{r.monthLabel}</span> },
            { key: "bills", header: "Bills", align: "right", csvValue: (r) => r.bills, render: (r) => r.bills },
            { key: "returns", header: "Returns", align: "right", csvValue: (r) => r.returns.toFixed(2), render: (r) => formatCurrency(r.returns, c) },
            { key: "tax", header: "Tax", align: "right", csvValue: (r) => r.tax.toFixed(2), render: (r) => formatCurrency(r.tax, c) },
            { key: "netSales", header: "Net Sales", align: "right", csvValue: (r) => r.netSales.toFixed(2), render: (r) => <span className="font-semibold">{formatCurrency(r.netSales, c)}</span> },
            { key: "cogs", header: "COGS", align: "right", csvValue: (r) => r.cogs.toFixed(2), render: (r) => formatCurrency(r.cogs, c) },
            { key: "profit", header: "Gross Profit", align: "right", csvValue: (r) => r.grossProfit.toFixed(2), render: (r) => <span className="font-semibold text-emerald-600">{formatCurrency(r.grossProfit, c)}</span> },
          ],
        });
      }

      case "product_sales": {
        const totalQty = bundle.productSales.reduce((s, x) => s + x.quantitySold, 0);
        const totalRev = bundle.productSales.reduce((s, x) => s + x.revenue, 0);
        const totalProfit = bundle.productSales.reduce((s, x) => s + x.grossProfit, 0);
        return makeResult({
          title: "Product-Wise Sales Report",
          csvName: `alphastock-product-sales-${startDate}-to-${endDate}.csv`,
          summary: [
            { label: "SKUs Sold", value: String(bundle.productSales.length), tone: "indigo" },
            { label: "Total Units Sold", value: String(totalQty) },
            { label: "Product Revenue", value: formatCurrency(totalRev, c), tone: "indigo" },
            { label: "Product Profit", value: formatCurrency(totalProfit, c), tone: "emerald" },
          ],
          chartTitle: "Top Products by Net Revenue",
          chartData: bundle.productSales.slice(0, 8).map((p) => ({
            name: p.sku,
            value: p.revenue,
          })),
          chartKey: "name",
          chartValueKey: "value",
          chartColor: "#10b981",
          rows: bundle.productSales,
          searchPlaceholder: "Search product name or SKU...",
          searchFilter: (r, query) =>
            r.productName.toLowerCase().includes(query) ||
            r.sku.toLowerCase().includes(query),
          columns: [
            { key: "sku", header: "SKU", csvValue: (r) => r.sku, render: (r) => <span className="font-mono text-xs">{r.sku}</span> },
            { key: "name", header: "Product", csvValue: (r) => r.productName, render: (r) => <span className="font-medium">{r.productName}</span> },
            { key: "cat", header: "Category", csvValue: (r) => r.categoryName, render: (r) => <Badge>{r.categoryName}</Badge> },
            { key: "qty", header: "Qty Sold", align: "right", csvValue: (r) => r.quantitySold, render: (r) => r.quantitySold },
            { key: "ret", header: "Returned", align: "right", csvValue: (r) => r.returnedQty, render: (r) => r.returnedQty },
            { key: "rev", header: "Revenue", align: "right", csvValue: (r) => r.revenue.toFixed(2), render: (r) => formatCurrency(r.revenue, c) },
            { key: "cogs", header: "Cost", align: "right", csvValue: (r) => r.cogs.toFixed(2), render: (r) => formatCurrency(r.cogs, c) },
            { key: "profit", header: "Profit", align: "right", csvValue: (r) => r.grossProfit.toFixed(2), render: (r) => <span className="font-semibold text-emerald-600">{formatCurrency(r.grossProfit, c)}</span> },
            { key: "margin", header: "Margin %", align: "right", csvValue: (r) => r.marginPct, render: (r) => `${r.marginPct}%` },
          ],
        });
      }

      case "category_sales": {
        const totalRev = bundle.categorySales.reduce((s, x) => s + x.revenue, 0);
        const totalUnits = bundle.categorySales.reduce((s, x) => s + x.unitsSold, 0);
        const totalProfit = bundle.categorySales.reduce((s, x) => s + x.grossProfit, 0);
        return makeResult({
          title: "Category-Wise Sales Report",
          csvName: `alphastock-category-sales-${startDate}-to-${endDate}.csv`,
          summary: [
            { label: "Active Categories", value: String(bundle.categorySales.length), tone: "indigo" },
            { label: "Total Units Sold", value: String(totalUnits) },
            { label: "Total Revenue", value: formatCurrency(totalRev, c), tone: "indigo" },
            { label: "Gross Profit", value: formatCurrency(totalProfit, c), tone: "emerald" },
          ],
          chartTitle: "Revenue by Category",
          chartData: bundle.categorySales.map((cat) => ({
            name: cat.categoryName,
            value: cat.revenue,
          })),
          chartKey: "name",
          chartValueKey: "value",
          chartColor: "#4f46e5",
          rows: bundle.categorySales,
          searchPlaceholder: "Search category...",
          searchFilter: (r, query) => r.categoryName.toLowerCase().includes(query),
          columns: [
            { key: "cat", header: "Category", csvValue: (r) => r.categoryName, render: (r) => <span className="font-semibold">{r.categoryName}</span> },
            { key: "skus", header: "SKUs Sold", align: "right", csvValue: (r) => r.skusSold, render: (r) => r.skusSold },
            { key: "units", header: "Units Sold", align: "right", csvValue: (r) => r.unitsSold, render: (r) => r.unitsSold },
            { key: "rev", header: "Revenue", align: "right", csvValue: (r) => r.revenue.toFixed(2), render: (r) => formatCurrency(r.revenue, c) },
            { key: "cogs", header: "Cost", align: "right", csvValue: (r) => r.cogs.toFixed(2), render: (r) => formatCurrency(r.cogs, c) },
            { key: "profit", header: "Gross Profit", align: "right", csvValue: (r) => r.grossProfit.toFixed(2), render: (r) => <span className="font-semibold text-emerald-600">{formatCurrency(r.grossProfit, c)}</span> },
            { key: "share", header: "Share %", align: "right", csvValue: (r) => r.sharePct, render: (r) => `${r.sharePct}%` },
          ],
        });
      }

      case "customer_sales": {
        const totalSpend = bundle.customerSales.reduce((s, x) => s + x.netSpend, 0);
        const totalDue = bundle.customerSales.reduce((s, x) => s + x.due, 0);
        return makeResult({
          title: "Customer-Wise Sales Report",
          csvName: `alphastock-customer-sales-${startDate}-to-${endDate}.csv`,
          summary: [
            { label: "Active Customers", value: String(bundle.customerSales.length), tone: "indigo" },
            { label: "Total Billed Spend", value: formatCurrency(totalSpend, c), tone: "indigo" },
            { label: "Collected", value: formatCurrency(totalSpend - totalDue, c), tone: "emerald" },
            { label: "Pending Dues", value: formatCurrency(totalDue, c), tone: totalDue > 0 ? "amber" : "default" },
          ],
          rows: bundle.customerSales,
          searchPlaceholder: "Search customer or phone...",
          searchFilter: (r, query) =>
            r.customerName.toLowerCase().includes(query) ||
            r.phone.toLowerCase().includes(query),
          columns: [
            { key: "name", header: "Customer", csvValue: (r) => r.customerName, render: (r) => <span className="font-medium">{r.customerName}</span> },
            { key: "phone", header: "Phone", csvValue: (r) => r.phone, render: (r) => r.phone },
            { key: "bills", header: "Bills", align: "right", csvValue: (r) => r.bills, render: (r) => r.bills },
            { key: "spend", header: "Net Spend", align: "right", csvValue: (r) => r.netSpend.toFixed(2), render: (r) => <span className="font-semibold">{formatCurrency(r.netSpend, c)}</span> },
            { key: "paid", header: "Paid", align: "right", csvValue: (r) => r.paid.toFixed(2), render: (r) => formatCurrency(r.paid, c) },
            { key: "due", header: "Due", align: "right", csvValue: (r) => r.due.toFixed(2), render: (r) => <span className={r.due > 0 ? "font-semibold text-amber-600" : "text-slate-400"}>{formatCurrency(r.due, c)}</span> },
            { key: "last", header: "Last Purchase", csvValue: (r) => r.lastPurchase, render: (r) => r.lastPurchase },
          ],
        });
      }

      case "cashier_sales": {
        const totalSales = bundle.cashierSales.reduce((s, x) => s + x.netSales, 0);
        const totalBills = bundle.cashierSales.reduce((s, x) => s + x.bills, 0);
        return makeResult({
          title: "Cashier-Wise Sales Report",
          csvName: `alphastock-cashier-sales-${startDate}-to-${endDate}.csv`,
          summary: [
            { label: "Active Staff", value: String(bundle.cashierSales.length), tone: "indigo" },
            { label: "Total Bills", value: String(totalBills) },
            { label: "Total Revenue", value: formatCurrency(totalSales, c), tone: "emerald" },
            { label: "Avg per Bill", value: formatCurrency(totalBills > 0 ? totalSales / totalBills : 0, c) },
          ],
          rows: bundle.cashierSales,
          searchPlaceholder: "Search staff member...",
          searchFilter: (r, query) => r.cashierName.toLowerCase().includes(query),
          columns: [
            { key: "name", header: "Staff Member", csvValue: (r) => r.cashierName, render: (r) => <span className="font-medium">{r.cashierName}</span> },
            { key: "role", header: "Role", csvValue: (r) => r.role, render: (r) => <Badge className="capitalize">{r.role}</Badge> },
            { key: "bills", header: "Bills", align: "right", csvValue: (r) => r.bills, render: (r) => r.bills },
            { key: "net", header: "Net Sales", align: "right", csvValue: (r) => r.netSales.toFixed(2), render: (r) => <span className="font-semibold">{formatCurrency(r.netSales, c)}</span> },
            { key: "avg", header: "Avg Bill", align: "right", csvValue: (r) => r.avgBillValue.toFixed(2), render: (r) => formatCurrency(r.avgBillValue, c) },
            { key: "cash", header: "Cash Sales", align: "right", csvValue: (r) => r.cashSales.toFixed(2), render: (r) => formatCurrency(r.cashSales, c) },
            { key: "digital", header: "UPI + Card", align: "right", csvValue: (r) => r.digitalSales.toFixed(2), render: (r) => formatCurrency(r.digitalSales, c) },
          ],
        });
      }

      case "payment_methods": {
        const total = bundle.paymentMethods.reduce((s, x) => s + x.netSales, 0);
        const collected = bundle.paymentMethods.reduce((s, x) => s + x.amountPaid, 0);
        return makeResult({
          title: "Payment Method Report",
          csvName: `alphastock-payment-methods-${startDate}-to-${endDate}.csv`,
          summary: [
            { label: "Methods Used", value: String(bundle.paymentMethods.length), tone: "indigo" },
            { label: "Total Billed", value: formatCurrency(total, c), tone: "indigo" },
            { label: "Amount Collected", value: formatCurrency(collected, c), tone: "emerald" },
            { label: "Pending Dues", value: formatCurrency(total - collected, c), tone: "amber" },
          ],
          chartTitle: "Revenue by Payment Method",
          chartData: bundle.paymentMethods.map((m) => ({
            name: m.label,
            value: m.netSales,
          })),
          chartKey: "name",
          chartValueKey: "value",
          chartColor: "#0ea5e9",
          rows: bundle.paymentMethods,
          columns: [
            { key: "method", header: "Method", csvValue: (r) => r.label, render: (r) => <span className="font-semibold">{r.label}</span> },
            { key: "bills", header: "Bills", align: "right", csvValue: (r) => r.bills, render: (r) => r.bills },
            { key: "share", header: "Share %", align: "right", csvValue: (r) => r.sharePct, render: (r) => `${r.sharePct}%` },
            { key: "net", header: "Net Sales", align: "right", csvValue: (r) => r.netSales.toFixed(2), render: (r) => formatCurrency(r.netSales, c) },
            { key: "paid", header: "Paid", align: "right", csvValue: (r) => r.amountPaid.toFixed(2), render: (r) => formatCurrency(r.amountPaid, c) },
            { key: "due", header: "Pending Due", align: "right", csvValue: (r) => r.dueAmount.toFixed(2), render: (r) => formatCurrency(r.dueAmount, c) },
          ],
        });
      }

      case "purchases": {
        const total = bundle.purchaseSuppliers.reduce((s, x) => s + x.totalAmount, 0);
        const due = bundle.purchaseSuppliers.reduce((s, x) => s + x.dueAmount, 0);
        const orders = bundle.purchaseSuppliers.reduce((s, x) => s + x.orders, 0);
        return makeResult({
          title: "Supplier-Wise Purchase Report",
          csvName: `alphastock-purchases-${startDate}-to-${endDate}.csv`,
          summary: [
            { label: "Suppliers", value: String(bundle.purchaseSuppliers.length), tone: "indigo" },
            { label: "Purchase Orders", value: String(orders) },
            { label: "Total Purchased", value: formatCurrency(total, c), tone: "indigo" },
            { label: "Supplier Payables", value: formatCurrency(due, c), tone: due > 0 ? "rose" : "default" },
          ],
          chartTitle: "Purchase Spend by Supplier",
          chartData: bundle.purchaseSuppliers.map((s) => ({
            name: s.supplierName,
            value: s.totalAmount,
          })),
          chartKey: "name",
          chartValueKey: "value",
          chartColor: "#f59e0b",
          rows: bundle.purchaseSuppliers,
          searchPlaceholder: "Search supplier...",
          searchFilter: (r, query) => r.supplierName.toLowerCase().includes(query),
          columns: [
            { key: "sup", header: "Supplier", csvValue: (r) => r.supplierName, render: (r) => <span className="font-medium">{r.supplierName}</span> },
            { key: "orders", header: "POs", align: "right", csvValue: (r) => r.orders, render: (r) => r.orders },
            { key: "qty", header: "Units In", align: "right", csvValue: (r) => r.itemsQty, render: (r) => r.itemsQty },
            { key: "sub", header: "Subtotal", align: "right", csvValue: (r) => r.subtotal.toFixed(2), render: (r) => formatCurrency(r.subtotal, c) },
            { key: "tax", header: "Tax Paid", align: "right", csvValue: (r) => r.taxAmount.toFixed(2), render: (r) => formatCurrency(r.taxAmount, c) },
            { key: "tot", header: "Total", align: "right", csvValue: (r) => r.totalAmount.toFixed(2), render: (r) => <span className="font-semibold">{formatCurrency(r.totalAmount, c)}</span> },
            { key: "paid", header: "Paid", align: "right", csvValue: (r) => r.amountPaid.toFixed(2), render: (r) => formatCurrency(r.amountPaid, c) },
            { key: "due", header: "Payable Due", align: "right", csvValue: (r) => r.dueAmount.toFixed(2), render: (r) => <span className={r.dueAmount > 0 ? "font-semibold text-rose-600" : "text-slate-400"}>{formatCurrency(r.dueAmount, c)}</span> },
          ],
        });
      }

      case "profit_loss": {
        const pl = bundle.profitLoss;
        const rows = [
          { metric: "Gross Billed Sales (Active Invoices)", note: "Excludes cancelled invoices", amount: pl.grossBilledRevenue },
          { metric: "Less: Invoice Discounts Applied", note: "Bill-level discounts", amount: -pl.discountsGiven },
          { metric: "Less: Customer Returns / Refunds", note: "Partial & line item returns", amount: -pl.returnsDeducted },
          { metric: "Net Sales (Including Tax)", note: "Reconciles identically with Dashboard Total Sales", amount: pl.netSalesIncludingTax },
          { metric: "Less: Output GST / Tax Collected", note: "Tax liability collected on sales", amount: -pl.taxCollected },
          { metric: "Net Revenue (Excluding Tax)", note: "Taxable top-line revenue", amount: pl.netSalesExcludingTax },
          { metric: "Less: Cost of Goods Sold (COGS)", note: "Purchase cost at time of sale for net units kept", amount: -pl.costOfGoodsSold },
          { metric: "Estimated Gross Profit", note: `Net Gross Margin: ${pl.grossMarginPct}%`, amount: pl.grossProfit },
          { metric: "Inventory Purchases (Period Outflow)", note: "Informational purchase cashflow", amount: pl.totalPurchasesValue },
        ];
        return makeResult({
          title: "Profit & Loss Statement",
          csvName: `alphastock-profit-loss-${startDate}-to-${endDate}.csv`,
          summary: [
            { label: "Net Revenue (Ex-Tax)", value: formatCurrency(pl.netSalesExcludingTax, c), tone: "indigo" },
            { label: "Cost of Goods Sold", value: formatCurrency(pl.costOfGoodsSold, c), tone: "amber" },
            { label: "Gross Profit", value: formatCurrency(pl.grossProfit, c), tone: pl.grossProfit >= 0 ? "emerald" : "rose" },
            { label: "Gross Margin %", value: `${pl.grossMarginPct}%`, tone: "emerald" },
          ],
          rows,
          columns: [
            { key: "metric", header: "Statement Line Item", csvValue: (r) => r.metric, render: (r) => <span className="font-medium">{r.metric}</span> },
            { key: "note", header: "Calculation Note", csvValue: (r) => r.note, render: (r) => <span className="text-xs text-slate-500">{r.note}</span> },
            { key: "amount", header: "Amount", align: "right", csvValue: (r) => r.amount.toFixed(2), render: (r) => <span className={cn("font-semibold", r.amount < 0 ? "text-rose-600" : "text-slate-900 dark:text-white")}>{formatCurrency(r.amount, c)}</span> },
          ],
        });
      }

      case "stock_valuation": {
        const totalUnits = bundle.stockValuation.reduce((s, x) => s + x.currentStock, 0);
        const totalCost = bundle.stockValuation.reduce((s, x) => s + x.costValue, 0);
        const totalRetail = bundle.stockValuation.reduce((s, x) => s + x.retailValue, 0);
        const potentialProfit = totalRetail - totalCost;
        return makeResult({
          title: "Inventory Stock Valuation Report",
          csvName: `alphastock-stock-valuation-${new Date().toISOString().slice(0, 10)}.csv`,
          summary: [
            { label: "Total Units On Hand", value: String(totalUnits), tone: "indigo" },
            { label: "Cost Valuation", value: formatCurrency(totalCost, c), helper: "Qty × Purchase price" },
            { label: "Retail Valuation", value: formatCurrency(totalRetail, c), helper: "Qty × Selling price", tone: "indigo" },
            { label: "Potential Profit", value: formatCurrency(potentialProfit, c), tone: "emerald" },
          ],
          rows: bundle.stockValuation,
          searchPlaceholder: "Search SKU or product...",
          searchFilter: (r, query) =>
            r.productName.toLowerCase().includes(query) ||
            r.sku.toLowerCase().includes(query),
          columns: [
            { key: "sku", header: "SKU", csvValue: (r) => r.sku, render: (r) => <span className="font-mono text-xs">{r.sku}</span> },
            { key: "name", header: "Product", csvValue: (r) => r.productName, render: (r) => <span className="font-medium">{r.productName}</span> },
            { key: "cat", header: "Category", csvValue: (r) => r.categoryName, render: (r) => <Badge>{r.categoryName}</Badge> },
            { key: "qty", header: "Stock", align: "right", csvValue: (r) => r.currentStock, render: (r) => `${r.currentStock} ${r.unit}` },
            { key: "pp", header: "Buy Price", align: "right", csvValue: (r) => r.purchasePrice.toFixed(2), render: (r) => formatCurrency(r.purchasePrice, c) },
            { key: "sp", header: "Sell Price", align: "right", csvValue: (r) => r.sellingPrice.toFixed(2), render: (r) => formatCurrency(r.sellingPrice, c) },
            { key: "cv", header: "Cost Value", align: "right", csvValue: (r) => r.costValue.toFixed(2), render: (r) => formatCurrency(r.costValue, c) },
            { key: "rv", header: "Retail Value", align: "right", csvValue: (r) => r.retailValue.toFixed(2), render: (r) => <span className="font-semibold">{formatCurrency(r.retailValue, c)}</span> },
            { key: "ppft", header: "Est. Profit", align: "right", csvValue: (r) => r.potentialProfit.toFixed(2), render: (r) => <span className="text-emerald-600 font-semibold">{formatCurrency(r.potentialProfit, c)}</span> },
          ],
        });
      }

      case "low_stock": {
        const outCount = bundle.lowStock.filter((x) => x.status === "out_of_stock").length;
        const lowCount = bundle.lowStock.length - outCount;
        const estBudget = bundle.lowStock.reduce((s, x) => s + x.estimatedCost, 0);
        return makeResult({
          title: "Low-Stock & Out-of-Stock Report",
          csvName: `alphastock-low-stock-${new Date().toISOString().slice(0, 10)}.csv`,
          summary: [
            { label: "Total Items Flagged", value: String(bundle.lowStock.length), tone: "amber" },
            { label: "Out of Stock", value: String(outCount), tone: "rose" },
            { label: "Low Stock", value: String(lowCount), tone: "amber" },
            { label: "Est. Reorder Cost", value: formatCurrency(estBudget, c), tone: "indigo" },
          ],
          rows: bundle.lowStock,
          searchPlaceholder: "Search product, SKU, supplier...",
          searchFilter: (r, query) =>
            r.productName.toLowerCase().includes(query) ||
            r.sku.toLowerCase().includes(query) ||
            r.supplierName.toLowerCase().includes(query),
          columns: [
            { key: "sku", header: "SKU", csvValue: (r) => r.sku, render: (r) => <span className="font-mono text-xs">{r.sku}</span> },
            { key: "name", header: "Product", csvValue: (r) => r.productName, render: (r) => <span className="font-medium">{r.productName}</span> },
            { key: "sup", header: "Supplier", csvValue: (r) => r.supplierName, render: (r) => r.supplierName },
            { key: "cur", header: "Current Stock", align: "right", csvValue: (r) => r.currentStock, render: (r) => `${r.currentStock} ${r.unit}` },
            { key: "min", header: "Reorder Level", align: "right", csvValue: (r) => r.reorderLevel, render: (r) => `${r.reorderLevel} ${r.unit}` },
            { key: "status", header: "Status", csvValue: (r) => r.status, render: (r) => <LowStockBadge status={r.status} /> },
            { key: "sug", header: "Suggested Qty", align: "right", csvValue: (r) => r.suggestedReorderQty, render: (r) => r.suggestedReorderQty },
            { key: "cost", header: "Est. Cost", align: "right", csvValue: (r) => r.estimatedCost.toFixed(2), render: (r) => formatCurrency(r.estimatedCost, c) },
            {
              key: "act",
              header: "Action",
              align: "right",
              csvValue: () => "",
              render: (r) => (
                <Link
                  href={adminPath(`/purchases/new?productId=${r.productId}`)}
                  className="inline-flex h-7 items-center gap-1 rounded-md bg-indigo-600 px-2.5 text-xs font-medium text-white hover:bg-indigo-700"
                >
                  <PackagePlus className="h-3 w-3" />
                  Reorder
                </Link>
              ),
            },
          ],
        });
      }

      case "stock_movements": {
        const stockIn = bundle.stockMovements.filter((m) => m.quantityChange > 0).reduce((s, m) => s + m.quantityChange, 0);
        const stockOut = bundle.stockMovements.filter((m) => m.quantityChange < 0).reduce((s, m) => s + Math.abs(m.quantityChange), 0);
        return makeResult({
          title: "Stock Movement Audit Report",
          csvName: `alphastock-stock-movements-${startDate}-to-${endDate}.csv`,
          summary: [
            { label: "Total Movements", value: String(bundle.stockMovements.length), tone: "indigo" },
            { label: "Total Units In", value: `+${stockIn}`, tone: "emerald" },
            { label: "Total Units Out", value: `-${stockOut}`, tone: "rose" },
            { label: "Net Unit Delta", value: `${stockIn - stockOut >= 0 ? "+" : ""}${stockIn - stockOut}` },
          ],
          rows: bundle.stockMovements,
          searchPlaceholder: "Search product, SKU, note...",
          searchFilter: (r, query) =>
            r.productName.toLowerCase().includes(query) ||
            r.sku.toLowerCase().includes(query) ||
            r.note.toLowerCase().includes(query),
          columns: [
            { key: "date", header: "Date", csvValue: (r) => r.date, render: (r) => <span className="text-xs whitespace-nowrap">{formatDateTime(r.date)}</span> },
            { key: "sku", header: "SKU", csvValue: (r) => r.sku, render: (r) => <span className="font-mono text-xs">{r.sku}</span> },
            { key: "prod", header: "Product", csvValue: (r) => r.productName, render: (r) => <span className="font-medium">{r.productName}</span> },
            { key: "type", header: "Type", csvValue: (r) => r.movementType, render: (r) => <Badge className="capitalize">{r.movementType}</Badge> },
            { key: "qty", header: "Qty Change", align: "right", csvValue: (r) => r.quantityChange, render: (r) => <span className={cn("font-semibold", r.quantityChange >= 0 ? "text-emerald-600" : "text-rose-600")}>{r.quantityChange >= 0 ? `+${r.quantityChange}` : r.quantityChange}</span> },
            { key: "user", header: "User", csvValue: (r) => r.userName, render: (r) => r.userName },
            { key: "note", header: "Note", csvValue: (r) => r.note, render: (r) => <span className="text-xs text-slate-500">{r.note}</span> },
          ],
        });
      }

      case "dues": {
        const receivables = bundle.dues.filter((d) => d.partyType.startsWith("Customer")).reduce((s, d) => s + d.dueAmount, 0);
        const payables = bundle.dues.filter((d) => d.partyType.startsWith("Supplier")).reduce((s, d) => s + d.dueAmount, 0);
        return makeResult({
          title: "Receivables & Payables Dues Report",
          csvName: `alphastock-dues-${new Date().toISOString().slice(0, 10)}.csv`,
          summary: [
            { label: "Open Invoices / POs", value: String(bundle.dues.length), tone: "indigo" },
            { label: "Customer Receivables", value: formatCurrency(receivables, c), tone: "amber" },
            { label: "Supplier Payables", value: formatCurrency(payables, c), tone: "rose" },
            { label: "Net Position", value: formatCurrency(receivables - payables, c), tone: receivables - payables >= 0 ? "emerald" : "rose" },
          ],
          rows: bundle.dues,
          searchPlaceholder: "Search party or invoice...",
          searchFilter: (r, query) =>
            r.partyName.toLowerCase().includes(query) ||
            r.referenceNumber.toLowerCase().includes(query),
          columns: [
            { key: "type", header: "Party Type", csvValue: (r) => r.partyType, render: (r) => <Badge variant={r.partyType.startsWith("Customer") ? "warning" : "danger"}>{r.partyType}</Badge> },
            { key: "party", header: "Party Name", csvValue: (r) => r.partyName, render: (r) => <span className="font-medium">{r.partyName}</span> },
            { key: "ref", header: "Invoice / PO", csvValue: (r) => r.referenceNumber, render: (r) => <span className="font-mono text-xs">{r.referenceNumber}</span> },
            { key: "date", header: "Date", csvValue: (r) => r.date, render: (r) => r.date },
            { key: "tot", header: "Total", align: "right", csvValue: (r) => r.totalAmount.toFixed(2), render: (r) => formatCurrency(r.totalAmount, c) },
            { key: "paid", header: "Paid", align: "right", csvValue: (r) => r.paidAmount.toFixed(2), render: (r) => formatCurrency(r.paidAmount, c) },
            { key: "due", header: "Pending Due", align: "right", csvValue: (r) => r.dueAmount.toFixed(2), render: (r) => <span className="font-bold text-amber-600 dark:text-amber-400">{formatCurrency(r.dueAmount, c)}</span> },
          ],
        });
      }

      case "tax_summary":
      default: {
        const ts = bundle.taxSummary;
        return makeResult({
          title: "GST / Tax Summary Report (Sales vs Purchases)",
          csvName: `alphastock-tax-summary-${startDate}-to-${endDate}.csv`,
          summary: [
            { label: "Output Tax (Sales)", value: formatCurrency(ts.outputTaxSales, c), tone: "indigo" },
            { label: "Input Tax Credit (Purchases)", value: formatCurrency(ts.inputTaxPurchases, c), tone: "emerald" },
            { label: "Net Tax Liability", value: formatCurrency(ts.netTaxPayable, c), tone: ts.netTaxPayable >= 0 ? "amber" : "emerald" },
            { label: "Tax Slabs", value: String(ts.slabs.length) },
          ],
          chartTitle: "Tax Collected vs Input Tax Paid by Rate",
          chartData: ts.slabs.map((s) => ({
            name: `${s.taxRate}% GST`,
            value: s.salesTaxCollected,
          })),
          chartKey: "name",
          chartValueKey: "value",
          chartColor: "#4f46e5",
          rows: ts.slabs,
          columns: [
            { key: "rate", header: "Tax Rate %", csvValue: (r) => `${r.taxRate}%`, render: (r) => <Badge variant="primary">{r.taxRate}%</Badge> },
            { key: "tsales", header: "Taxable Sales (Ex-Tax)", align: "right", csvValue: (r) => r.taxableSalesExTax.toFixed(2), render: (r) => formatCurrency(r.taxableSalesExTax, c) },
            { key: "stax", header: "Sales Tax Collected", align: "right", csvValue: (r) => r.salesTaxCollected.toFixed(2), render: (r) => <span className="font-semibold text-indigo-600">{formatCurrency(r.salesTaxCollected, c)}</span> },
            { key: "tpur", header: "Taxable Purchases", align: "right", csvValue: (r) => r.taxablePurchasesExTax.toFixed(2), render: (r) => formatCurrency(r.taxablePurchasesExTax, c) },
            { key: "ptax", header: "Purchase Tax Paid", align: "right", csvValue: (r) => r.purchaseTaxPaid.toFixed(2), render: (r) => <span className="font-semibold text-emerald-600">{formatCurrency(r.purchaseTaxPaid, c)}</span> },
          ],
        });
      }
    }
  }, [bundle, activeTab, tableSearch, startDate, endDate]);

  return (
    <div className="space-y-6">
      <div className="print:hidden">
        <PageHeader
          title="Analytics & Reports Center"
          description="14 real-time financial, inventory, tax, and staff reports computed directly from store transactions."
          badge={<Badge variant="primary">14 Reports</Badge>}
          actions={
            <>
              <Button
                variant="outline"
                onClick={() => window.print()}
                leftIcon={<Printer className="h-4 w-4" />}
              >
                Print Report
              </Button>
              <Button
                onClick={() => activeReportView?.exportCsv()}
                disabled={!activeReportView}
                leftIcon={<Download className="h-4 w-4" />}
              >
                Export CSV
              </Button>
            </>
          }
        />
      </div>

      {/* Report Tab Selector */}
      <div className="print:hidden flex flex-wrap gap-1.5 rounded-2xl border border-slate-200 bg-white p-2 dark:border-slate-800 dark:bg-slate-900">
        {REPORT_TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => {
              setActiveTab(tab.id);
              setTableSearch("");
            }}
            className={cn(
              "rounded-xl px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer",
              activeTab === tab.id
                ? "bg-indigo-600 text-white shadow-2xs"
                : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <ReportFilters
        activeTab={activeTab}
        startDate={startDate}
        endDate={endDate}
        onStartDateChange={setStartDate}
        onEndDateChange={setEndDate}
        onApplyPreset={applyPreset}
        categoryId={categoryId}
        onCategoryChange={setCategoryId}
        supplierId={supplierId}
        onSupplierChange={setSupplierId}
        paymentMethod={paymentMethod}
        onPaymentMethodChange={setPaymentMethod}
        movementType={movementType}
        onMovementTypeChange={setMovementType}
        duesType={duesType}
        onDuesTypeChange={setDuesType}
        categories={categories}
        suppliers={suppliers}
      />

      {loadError ? (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700"
        >
          {loadError}
        </div>
      ) : !activeReportView || !bundle ? (
        <LoadingSkeleton className="h-96 w-full rounded-2xl" />
      ) : (
        <div className="space-y-6">
          {/* Print Header */}
          <div className="hidden print:block border-b border-slate-300 pb-3">
            <h1 className="text-xl font-bold">{activeReportView.title}</h1>
            <p className="text-xs text-slate-600">
              Period: {startDate} to {endDate} · Generated{" "}
              {formatDateTime(new Date().toISOString())}
            </p>
          </div>

          <SummaryCards items={activeReportView.summary} />

          {activeReportView.chartData &&
            activeReportView.chartData.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle>{activeReportView.chartTitle}</CardTitle>
                  <CardDescription>
                    Visual summary for {startDate} to {endDate}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {!mounted ? (
                    <LoadingSkeleton className="h-64 w-full rounded-xl" />
                  ) : (
                    <div className="h-64 w-full">
                      <ResponsiveContainer width="100%" height={256} minWidth={0}>
                        <BarChart data={activeReportView.chartData}>
                          <CartesianGrid
                            strokeDasharray="3 3"
                            vertical={false}
                            stroke="#e2e8f0"
                          />
                          <XAxis
                            dataKey={activeReportView.chartKey ?? "name"}
                            tickLine={false}
                            axisLine={false}
                            tick={{ fill: "#64748b", fontSize: 11 }}
                          />
                          <YAxis
                            tickLine={false}
                            axisLine={false}
                            tick={{ fill: "#64748b", fontSize: 11 }}
                          />
                          <Tooltip
                            formatter={(val) => [
                              formatCurrency(Number(val ?? 0), bundle.currency),
                              "Amount",
                            ]}
                          />
                          <Bar
                            dataKey={activeReportView.chartValueKey ?? "value"}
                            fill={activeReportView.chartColor ?? "#4f46e5"}
                            radius={[6, 6, 0, 0]}
                            maxBarSize={42}
                          />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </CardContent>
              </Card>
            )}

          <ReportTable
            title={activeReportView.title}
            rows={activeReportView.filteredRows as Array<never>}
            columns={activeReportView.columns as ReportColumn<never>[]}
            searchPlaceholder={activeReportView.searchPlaceholder}
            searchFilter={
              activeReportView.searchFilter as
                | ((row: never, query: string) => boolean)
                | undefined
            }
            searchQuery={tableSearch}
            onSearchQueryChange={setTableSearch}
            rowKey={(_, i) => `${activeTab}-${i}`}
          />
        </div>
      )}
    </div>
  );
}
