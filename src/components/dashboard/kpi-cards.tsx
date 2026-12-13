import {
  AlertOctagon,
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  DollarSign,
  Minus,
  Package,
  ReceiptText,
  TrendingUp,
  Truck,
  Wallet,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui";
import { cn } from "@/lib/utils";
import type { DashboardKpiCard } from "@/lib/services/dashboard";
import type { KpiMetric } from "@/types";

const KPI_ICON_MAP = {
  "total-sales": DollarSign,
  "todays-sales": DollarSign,
  "bills-count": ReceiptText,
  "bills-today": ReceiptText,
  "avg-bill": TrendingUp,
  "gross-profit": TrendingUp,
  "total-products": Package,
  "low-stock": AlertTriangle,
  "low-stock-items": AlertTriangle,
  "out-of-stock": AlertOctagon,
  "customer-dues": Wallet,
  "supplier-dues": Truck,
} as const;

const TONE_STYLES: Record<
  KpiMetric["tone"],
  { iconBg: string }
> = {
  indigo: {
    iconBg:
      "bg-indigo-50 text-indigo-600 ring-1 ring-indigo-100 dark:bg-indigo-950/60 dark:text-indigo-400 dark:ring-indigo-900",
  },
  emerald: {
    iconBg:
      "bg-emerald-50 text-emerald-600 ring-1 ring-emerald-100 dark:bg-emerald-950/60 dark:text-emerald-400 dark:ring-emerald-900",
  },
  amber: {
    iconBg:
      "bg-amber-50 text-amber-600 ring-1 ring-amber-100 dark:bg-amber-950/60 dark:text-amber-400 dark:ring-amber-900",
  },
  rose: {
    iconBg:
      "bg-rose-50 text-rose-600 ring-1 ring-rose-100 dark:bg-rose-950/60 dark:text-rose-400 dark:ring-rose-900",
  },
};

export function KpiCards({
  metrics,
}: {
  metrics: Array<KpiMetric | DashboardKpiCard>;
}) {
  return (
    <section
      aria-label="Key Performance Indicators"
      className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5"
    >
      {metrics.map((metric) => {
        const Icon =
          KPI_ICON_MAP[metric.id as keyof typeof KPI_ICON_MAP] ?? DollarSign;
        const style = TONE_STYLES[metric.tone];

        const badgeClass =
          metric.trend === "up"
            ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
            : metric.trend === "down"
              ? "bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300"
              : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300";

        return (
          <Card
            key={metric.id}
            className="transition-all duration-150 hover:border-slate-300 hover:shadow-sm dark:hover:border-slate-700"
          >
            <CardContent className="p-4 sm:p-5">
              <div className="flex items-start justify-between gap-2.5">
                <div className="min-w-0 space-y-1">
                  <p className="truncate text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {metric.label}
                  </p>
                  <p className="truncate text-xl font-bold tracking-tight text-slate-900 sm:text-2xl dark:text-white">
                    {metric.value}
                  </p>
                </div>
                <div
                  className={cn(
                    "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl",
                    style.iconBg
                  )}
                >
                  <Icon className="h-4.5 w-4.5" aria-hidden="true" />
                </div>
              </div>

              <div className="mt-3.5 flex items-center justify-between gap-2 text-xs">
                <span
                  className={cn(
                    "inline-flex shrink-0 items-center gap-0.5 rounded-full px-2 py-0.5 font-semibold",
                    badgeClass
                  )}
                >
                  {metric.trend === "up" ? (
                    <ArrowUpRight className="h-3 w-3" />
                  ) : metric.trend === "down" ? (
                    <ArrowDownRight className="h-3 w-3" />
                  ) : (
                    <Minus className="h-3 w-3" />
                  )}
                  {metric.change}
                </span>
                <span className="truncate text-slate-500 dark:text-slate-400">
                  {metric.helperText}
                </span>
              </div>
            </CardContent>
          </Card>
        );
      })}
    </section>
  );
}
