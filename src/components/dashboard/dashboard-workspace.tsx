"use client";
import { adminPath } from "@/lib/constants";

import * as React from "react";
import Link from "next/link";
import {
  Bell,
  CalendarDays,
  PackagePlus,
  Receipt,
  ShieldCheck,
} from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  Input,
  LoadingSkeleton,
} from "@/components/ui";
import { PageHeader } from "@/components/shared/page-header";
import { KpiCards } from "@/components/dashboard/kpi-cards";
import {
  CategorySalesDonutChart,
  HourlySalesChart,
  PaymentSplitDonutChart,
  SalesTrendChart,
  SalesVsPurchasesChart,
  TopBestSellersChart,
} from "@/components/dashboard/analytics-charts";
import {
  SlowMovingProductsPanel,
  TopCustomersPanel,
} from "@/components/dashboard/dashboard-insights-panels";
import { LowStockAlertsPanel } from "@/components/dashboard/low-stock-alerts-panel";
import { RecentBillsTable } from "@/components/dashboard/recent-bills-table";
import { useWorkspaceSession } from "@/components/auth/workspace-session-context";
import { can } from "@/lib/auth/permissions";
import { useHasMounted } from "@/hooks/use-has-mounted";
import { useDemoStoreVersion } from "@/lib/demo-store";
import {
  getDashboardAnalytics,
  type DashboardAnalyticsData,
  type DashboardDatePreset,
} from "@/lib/services/dashboard";
import type { RecentBill } from "@/types";
import type { UserRole } from "@/types/database";

const PRESETS: Array<{ id: DashboardDatePreset; label: string }> = [
  { id: "today", label: "Today" },
  { id: "7d", label: "7 Days" },
  { id: "30d", label: "30 Days" },
  { id: "month", label: "This Month" },
  { id: "custom", label: "Custom" },
];

export function DashboardWorkspace() {
  const storeVersion = useDemoStoreVersion();

  const [preset, setPreset] = React.useState<DashboardDatePreset>("month");
  const [customStart, setCustomStart] = React.useState(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-01`;
  });
  const [customEnd, setCustomEnd] = React.useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [data, setData] = React.useState<DashboardAnalyticsData | null>(null);
  const [loadError, setLoadError] = React.useState<string | null>(null);

  const mounted = useHasMounted();
  const session = useWorkspaceSession();
  const viewerRole: UserRole = session.userRole;
  const viewerUserId = session.userId;
  const isCashier = viewerRole === "cashier";
  const canReorder = can(viewerRole, "create", "purchases");

  React.useEffect(() => {
    if (!mounted) return;
    let active = true;
    getDashboardAnalytics({
      preset,
      customStart,
      customEnd,
      viewerRole,
      viewerUserId,
    })
      .then((overview) => {
        if (active) {
          setData(overview);
          setLoadError(null);
        }
      })
      .catch((err) => {
        if (active) {
          setLoadError(
            err instanceof Error
              ? err.message
              : "Failed to calculate dashboard analytics."
          );
        }
      });
    return () => {
      active = false;
    };
  }, [mounted, preset, customStart, customEnd, viewerRole, viewerUserId, storeVersion]);

  const recentBillRows: RecentBill[] = React.useMemo(() => {
    if (!data) return [];
    return data.recentSales.map((sale) => ({
      id: sale.id,
      invoiceNumber: sale.invoice_number,
      customerName: sale.customerName,
      customerPhone: sale.customerPhone,
      itemsCount: sale.items.length,
      totalAmount: sale.total_amount,
      paymentMethod:
        sale.payment_method === "upi"
          ? "UPI"
          : sale.payment_method === "card"
            ? "Card"
            : sale.payment_method === "bank_transfer" ||
                sale.payment_method === "credit"
              ? "Bank Transfer"
              : "Cash",
      status: sale.is_cancelled
        ? "cancelled"
        : sale.payment_status === "paid"
          ? "paid"
          : "pending",
      issuedAt: sale.sale_date,
    }));
  }, [data]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Welcome back to AlphaStock"
        description="Real-time revenue, profit margins, stock alerts, and counter analytics powered by store data."
        badge={
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="primary" dot>
              <CalendarDays className="h-3 w-3" />
              {data
                ? `${data.range.startDate} to ${data.range.endDate}`
                : "Loading range..."}
            </Badge>
            {isCashier && (
              <Badge variant="warning" dot>
                <ShieldCheck className="h-3 w-3" />
                Cashier View · Own Sales Only
              </Badge>
            )}
          </div>
        }
        actions={
          <>
            <Link
              href={adminPath("/notifications")}
              className="inline-flex h-9.5 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 text-sm font-medium text-slate-700 shadow-2xs transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <Bell className="h-4 w-4 text-slate-500" />
              Alerts Center
            </Link>
            {can(viewerRole, "create", "products") && (
              <Link
                href={adminPath("/products")}
                className="inline-flex h-9.5 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 text-sm font-medium text-slate-700 shadow-2xs transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <PackagePlus className="h-4 w-4 text-slate-500" />
                Products
              </Link>
            )}
            <Link
              href={adminPath("/pos")}
              className="inline-flex h-9.5 items-center gap-2 rounded-lg bg-indigo-600 px-4 text-sm font-medium text-white shadow-xs transition-colors hover:bg-indigo-700"
            >
              <Receipt className="h-4 w-4" />
              New POS Bill
            </Link>
          </>
        }
      />

      {/* Date Range Filter Bar */}
      <Card>
        <CardContent className="pt-4 pb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            {PRESETS.map((item) => (
              <Button
                key={item.id}
                size="sm"
                variant={preset === item.id ? "primary" : "outline"}
                onClick={() => setPreset(item.id)}
              >
                {item.label}
              </Button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {preset === "custom" ? (
              <div className="flex flex-wrap items-center gap-2">
                <Input
                  type="date"
                  value={customStart}
                  onChange={(e) => setCustomStart(e.target.value)}
                  aria-label="Custom start date"
                  className="h-8.5 w-40"
                />
                <span className="text-xs text-slate-400">to</span>
                <Input
                  type="date"
                  value={customEnd}
                  onChange={(e) => setCustomEnd(e.target.value)}
                  aria-label="Custom end date"
                  className="h-8.5 w-40"
                />
              </div>
            ) : (
              data && (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Compared against previous period:{" "}
                  <span className="font-semibold text-slate-700 dark:text-slate-200">
                    {data.range.prevStartDate} → {data.range.prevEndDate}
                  </span>
                </p>
              )
            )}
          </div>
        </CardContent>
      </Card>

      {loadError ? (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-300"
        >
          {loadError}
        </div>
      ) : !data ? (
        <LoadingSkeleton className="h-96 w-full rounded-2xl" />
      ) : (
        <>
          <KpiCards metrics={data.kpis} />

          {/* Row 1: Trend + Sales vs Purchases */}
          <section
            aria-label="Revenue Trends"
            className="grid grid-cols-1 gap-6 xl:grid-cols-12"
          >
            <div className={isCashier ? "xl:col-span-12" : "xl:col-span-7"}>
              <SalesTrendChart
                data={data.salesTrend}
                granularity={data.range.granularity}
                currency={data.currency}
              />
            </div>
            {!isCashier && (
              <div className="xl:col-span-5">
                <SalesVsPurchasesChart
                  data={data.salesVsPurchases}
                  currency={data.currency}
                />
              </div>
            )}
          </section>

          {/* Row 2: Top 10 Best-Sellers + Category Donut */}
          <section
            aria-label="Product & Category Analytics"
            className="grid grid-cols-1 gap-6 xl:grid-cols-12"
          >
            <div className="xl:col-span-7">
              <TopBestSellersChart
                products={data.topProducts}
                currency={data.currency}
              />
            </div>
            <div className="xl:col-span-5">
              <CategorySalesDonutChart
                data={data.categorySales}
                currency={data.currency}
              />
            </div>
          </section>

          {/* Row 3: Payment Split + Peak Business Hours */}
          <section
            aria-label="Payment Methods & Hourly Traffic"
            className="grid grid-cols-1 gap-6 xl:grid-cols-12"
          >
            <div className="xl:col-span-5">
              <PaymentSplitDonutChart
                data={data.paymentMethodSplit}
                currency={data.currency}
              />
            </div>
            <div className="xl:col-span-7">
              <HourlySalesChart
                data={data.salesByHour}
                currency={data.currency}
              />
            </div>
          </section>

          {/* Row 4: Low Stock Alerts + Recent 10 Bills */}
          <section
            aria-label="Alerts and Recent Billing"
            className="grid grid-cols-1 gap-6 xl:grid-cols-12"
          >
            <div className="xl:col-span-5">
              <LowStockAlertsPanel
                items={data.lowStockAlerts}
                canReorder={canReorder}
              />
            </div>
            <div className="xl:col-span-7">
              <RecentBillsTable bills={recentBillRows} />
            </div>
          </section>

          {/* Row 5: Slow-Moving Products + Top Customers */}
          <section
            aria-label="Inventory Velocity and Customer Spend"
            className="grid grid-cols-1 gap-6 xl:grid-cols-12"
          >
            <div className="xl:col-span-6">
              <SlowMovingProductsPanel
                items={data.slowMovingProducts}
                currency={data.currency}
              />
            </div>
            <div className="xl:col-span-6">
              <TopCustomersPanel
                customers={data.topCustomers}
                currency={data.currency}
              />
            </div>
          </section>
        </>
      )}
    </div>
  );
}
