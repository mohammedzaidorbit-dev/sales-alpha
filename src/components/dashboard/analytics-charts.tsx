"use client";

import * as React from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { BarChart3 } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  LoadingSkeleton,
  Tabs,
  TabsList,
  TabsTrigger,
} from "@/components/ui";
import { useHasMounted } from "@/hooks/use-has-mounted";
import { formatCurrency } from "@/lib/utils";
import type {
  CategorySalesPoint,
  HourlySalesPoint,
  PaymentMethodSplitPoint,
  SalesVsPurchasesPoint,
} from "@/lib/services/dashboard";

const CHART_COLORS = [
  "#4f46e5",
  "#10b981",
  "#f59e0b",
  "#0ea5e9",
  "#ec4899",
  "#8b5cf6",
  "#14b8a6",
];

const TOOLTIP_STYLE = {
  backgroundColor: "#ffffff",
  borderColor: "#e2e8f0",
  borderRadius: "12px",
  boxShadow: "0 10px 15px -3px rgba(15, 23, 42, 0.08)",
  fontSize: "12px",
  color: "#0f172a",
};

function formatCompactMoneyAxis(value: number, currency: string): string {
  const symbol = currency === "INR" ? "₹" : "$";
  if (Math.abs(value) >= 1000) {
    return `${symbol}${(value / 1000).toFixed(0)}k`;
  }
  return `${symbol}${value}`;
}

export function SalesTrendChart({
  data,
  granularity,
  currency,
}: {
  data: Array<{ dateKey: string; label: string; sales: number; bills: number }>;
  granularity: "day" | "month";
  currency: string;
}) {
  const mounted = useHasMounted();
  const hasSales = React.useMemo(
    () => data.some((d) => d.sales > 0),
    [data]
  );
  const totalRevenue = React.useMemo(
    () => data.reduce((sum, item) => sum + item.sales, 0),
    [data]
  );

  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle>
          {granularity === "day" ? "Daily Sales Trend" : "Monthly Sales Trend"}
        </CardTitle>
        <CardDescription>
          Net billed sales after returns ({formatCurrency(totalRevenue, currency)})
        </CardDescription>
      </CardHeader>
      <CardContent>
        {!mounted ? (
          <LoadingSkeleton className="h-72 w-full rounded-xl" />
        ) : !hasSales ? (
          <EmptyState
            icon={<BarChart3 className="h-6 w-6" />}
            title="No sales in this range"
            description="Complete POS bills or pick a broader date range to see trend lines."
          />
        ) : (
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height={288} minWidth={0}>
              <AreaChart
                data={data}
                margin={{ top: 8, right: 12, left: 0, bottom: 4 }}
              >
                <defs>
                  <linearGradient id="alphaSalesFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#4f46e5" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="#4f46e5" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                <XAxis
                  dataKey="label"
                  tickLine={false}
                  axisLine={false}
                  tick={{ fill: "#64748b", fontSize: 11 }}
                />
                <YAxis
                  tickLine={false}
                  axisLine={false}
                  tick={{ fill: "#64748b", fontSize: 11 }}
                  tickFormatter={(v: number) => formatCompactMoneyAxis(v, currency)}
                />
                <Tooltip
                  contentStyle={TOOLTIP_STYLE}
                  formatter={(value, name) => [
                    name === "sales"
                      ? formatCurrency(Number(value ?? 0), currency)
                      : `${value} bills`,
                    name === "sales" ? "Net Sales" : "Bills",
                  ]}
                />
                <Area
                  type="monotone"
                  dataKey="sales"
                  stroke="#4f46e5"
                  strokeWidth={2.5}
                  fill="url(#alphaSalesFill)"
                  activeDot={{ r: 5, fill: "#4f46e5" }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function SalesVsPurchasesChart({
  data,
  currency,
}: {
  data: SalesVsPurchasesPoint[];
  currency: string;
}) {
  const mounted = useHasMounted();

  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle>Sales vs Purchases by Month</CardTitle>
        <CardDescription>
          Monthly net revenue compared against inventory purchase spend
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="mb-3 flex items-center gap-5 text-xs text-slate-500 dark:text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-indigo-600" />
            Sales Revenue
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-amber-500" />
            Purchases Spend
          </span>
        </div>

        {!mounted ? (
          <LoadingSkeleton className="h-64 w-full rounded-xl" />
        ) : data.length === 0 ? (
          <EmptyState
            icon={<BarChart3 className="h-6 w-6" />}
            title="No monthly transactions yet"
            description="Record sales or stock purchases to compare monthly inflows and outflows."
          />
        ) : (
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height={256} minWidth={0}>
              <BarChart
                data={data}
                margin={{ top: 8, right: 12, left: 0, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                <XAxis
                  dataKey="monthLabel"
                  tickLine={false}
                  axisLine={false}
                  tick={{ fill: "#64748b", fontSize: 11 }}
                />
                <YAxis
                  tickLine={false}
                  axisLine={false}
                  tick={{ fill: "#64748b", fontSize: 11 }}
                  tickFormatter={(v: number) => formatCompactMoneyAxis(v, currency)}
                />
                <Tooltip
                  contentStyle={TOOLTIP_STYLE}
                  formatter={(value, name) => [
                    formatCurrency(Number(value ?? 0), currency),
                    name === "sales" ? "Sales" : "Purchases",
                  ]}
                />
                <Bar dataKey="sales" fill="#4f46e5" radius={[6, 6, 0, 0]} maxBarSize={32} />
                <Bar dataKey="purchases" fill="#f59e0b" radius={[6, 6, 0, 0]} maxBarSize={32} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function TopBestSellersChart({
  products,
  currency,
}: {
  products: Array<{
    id: string;
    name: string;
    sku: string;
    category: string;
    unitsSold: number;
    revenue: number;
  }>;
  currency: string;
}) {
  const [metric, setMetric] = React.useState<"revenue" | "unitsSold">("revenue");
  const mounted = useHasMounted();

  const chartData = React.useMemo(
    () =>
      products.map((item) => ({
        ...item,
        shortName:
          item.name.length > 20 ? `${item.name.slice(0, 19)}…` : item.name,
      })),
    [products]
  );

  return (
    <Card className="h-full">
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle>Top 10 Best-Selling Products</CardTitle>
          <CardDescription>Ranked by net revenue or units sold</CardDescription>
        </div>

        <Tabs
          value={metric}
          onValueChange={(val) => setMetric(val as "revenue" | "unitsSold")}
          className="w-auto"
        >
          <TabsList>
            <TabsTrigger value="revenue">Revenue</TabsTrigger>
            <TabsTrigger value="unitsSold">Units</TabsTrigger>
          </TabsList>
        </Tabs>
      </CardHeader>

      <CardContent>
        {!mounted ? (
          <LoadingSkeleton className="h-76 w-full rounded-xl" />
        ) : chartData.length === 0 ? (
          <EmptyState
            icon={<BarChart3 className="h-6 w-6" />}
            title="No product sales in this range"
            description="No active SKUs were sold within the selected dates."
          />
        ) : (
          <div className="h-76 w-full">
            <ResponsiveContainer width="100%" height={304} minWidth={0}>
              <BarChart
                data={chartData}
                layout="vertical"
                margin={{ top: 4, right: 16, left: 4, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#e2e8f0" />
                <XAxis
                  type="number"
                  tickLine={false}
                  axisLine={false}
                  tick={{ fill: "#64748b", fontSize: 11 }}
                  tickFormatter={(val: number) =>
                    metric === "revenue"
                      ? formatCompactMoneyAxis(val, currency)
                      : `${val}`
                  }
                />
                <YAxis
                  type="category"
                  dataKey="shortName"
                  width={126}
                  tickLine={false}
                  axisLine={false}
                  tick={{ fill: "#334155", fontSize: 11 }}
                />
                <Tooltip
                  contentStyle={TOOLTIP_STYLE}
                  formatter={(value) => [
                    metric === "revenue"
                      ? formatCurrency(Number(value ?? 0), currency)
                      : `${value} units`,
                    metric === "revenue" ? "Net Revenue" : "Units Sold",
                  ]}
                />
                <Bar dataKey={metric} fill="#4f46e5" radius={[0, 6, 6, 0]} barSize={18} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function CategorySalesDonutChart({
  data,
  currency,
}: {
  data: CategorySalesPoint[];
  currency: string;
}) {
  const mounted = useHasMounted();

  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle>Category-Wise Sales</CardTitle>
        <CardDescription>Share of net revenue across product categories</CardDescription>
      </CardHeader>
      <CardContent>
        {!mounted ? (
          <LoadingSkeleton className="h-76 w-full rounded-xl" />
        ) : data.length === 0 ? (
          <EmptyState
            icon={<BarChart3 className="h-6 w-6" />}
            title="No category sales data"
            description="Category share appears once sales exist in the selected period."
          />
        ) : (
          <div className="grid grid-cols-1 items-center gap-4 sm:grid-cols-2">
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height={224} minWidth={0}>
                <PieChart>
                  <Pie
                    data={data}
                    dataKey="revenue"
                    nameKey="category"
                    innerRadius={52}
                    outerRadius={82}
                    paddingAngle={3}
                  >
                    {data.map((entry, idx) => (
                      <Cell
                        key={entry.category}
                        fill={CHART_COLORS[idx % CHART_COLORS.length]}
                      />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={TOOLTIP_STYLE}
                    formatter={(val) => [
                      formatCurrency(Number(val ?? 0), currency),
                      "Revenue",
                    ]}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="space-y-2.5">
              {data.map((item, idx) => (
                <div
                  key={item.category}
                  className="flex items-center justify-between gap-2 text-xs"
                >
                  <span className="flex items-center gap-2 truncate text-slate-700 dark:text-slate-200">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{
                        backgroundColor: CHART_COLORS[idx % CHART_COLORS.length],
                      }}
                    />
                    <span className="truncate font-medium">{item.category}</span>
                  </span>
                  <span className="shrink-0 text-right font-semibold text-slate-900 dark:text-white">
                    {item.sharePct}%{" "}
                    <span className="font-normal text-slate-400">
                      ({formatCurrency(item.revenue, currency)})
                    </span>
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function PaymentSplitDonutChart({
  data,
  currency,
}: {
  data: PaymentMethodSplitPoint[];
  currency: string;
}) {
  const mounted = useHasMounted();

  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle>Payment Method Split</CardTitle>
        <CardDescription>Cash, UPI, Card, and Credit distribution</CardDescription>
      </CardHeader>
      <CardContent>
        {!mounted ? (
          <LoadingSkeleton className="h-64 w-full rounded-xl" />
        ) : data.length === 0 ? (
          <EmptyState
            icon={<BarChart3 className="h-6 w-6" />}
            title="No payments recorded"
            description="Payment mix renders when bills are completed in this period."
          />
        ) : (
          <div className="grid grid-cols-1 items-center gap-4 sm:grid-cols-2">
            <div className="h-52 w-full">
              <ResponsiveContainer width="100%" height={208} minWidth={0}>
                <PieChart>
                  <Pie
                    data={data}
                    dataKey="revenue"
                    nameKey="label"
                    innerRadius={48}
                    outerRadius={78}
                    paddingAngle={3}
                  >
                    {data.map((entry, idx) => (
                      <Cell
                        key={entry.method}
                        fill={CHART_COLORS[idx % CHART_COLORS.length]}
                      />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={TOOLTIP_STYLE}
                    formatter={(val) => [
                      formatCurrency(Number(val ?? 0), currency),
                      "Revenue",
                    ]}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="space-y-2.5">
              {data.map((item, idx) => (
                <div
                  key={item.method}
                  className="flex items-center justify-between gap-2 text-xs"
                >
                  <span className="flex items-center gap-2 text-slate-700 dark:text-slate-200">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{
                        backgroundColor: CHART_COLORS[idx % CHART_COLORS.length],
                      }}
                    />
                    <span className="font-medium">
                      {item.label} ({item.bills})
                    </span>
                  </span>
                  <span className="font-semibold text-slate-900 dark:text-white">
                    {item.sharePct}% · {formatCurrency(item.revenue, currency)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function HourlySalesChart({
  data,
  currency,
}: {
  data: HourlySalesPoint[];
  currency: string;
}) {
  const mounted = useHasMounted();
  const hasBills = React.useMemo(() => data.some((d) => d.bills > 0), [data]);
  const peakHour = React.useMemo(() => {
    if (!hasBills) return null;
    return [...data].sort((a, b) => b.revenue - a.revenue)[0];
  }, [data, hasBills]);

  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle>Sales by Hour of Day</CardTitle>
        <CardDescription>
          {peakHour
            ? `Peak hour: ${peakHour.label} (${formatCurrency(peakHour.revenue, currency)}, ${peakHour.bills} bills)`
            : "Identifies peak counter traffic hours"}
        </CardDescription>
      </CardHeader>
      <CardContent>
        {!mounted ? (
          <LoadingSkeleton className="h-56 w-full rounded-xl" />
        ) : !hasBills ? (
          <EmptyState
            icon={<BarChart3 className="h-6 w-6" />}
            title="No hourly traffic yet"
            description="Complete POS bills to visualize peak business hours."
          />
        ) : (
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height={224} minWidth={0}>
              <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                <XAxis
                  dataKey="label"
                  tickLine={false}
                  axisLine={false}
                  tick={{ fill: "#64748b", fontSize: 10 }}
                />
                <YAxis
                  tickLine={false}
                  axisLine={false}
                  tick={{ fill: "#64748b", fontSize: 11 }}
                  tickFormatter={(v: number) => formatCompactMoneyAxis(v, currency)}
                />
                <Tooltip
                  contentStyle={TOOLTIP_STYLE}
                  formatter={(value) => [
                    formatCurrency(Number(value ?? 0), currency),
                    "Revenue",
                  ]}
                />
                <Bar dataKey="revenue" fill="#10b981" radius={[5, 5, 0, 0]} maxBarSize={24} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
