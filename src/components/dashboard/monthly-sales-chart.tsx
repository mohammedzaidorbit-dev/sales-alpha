"use client";

import * as React from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  LoadingSkeleton,
  Tabs,
  TabsList,
  TabsTrigger,
} from "@/components/ui";
import { formatCurrency } from "@/lib/utils";
import { useHasMounted } from "@/hooks/use-has-mounted";
import type { MonthlySalesPoint } from "@/types";

interface MonthlySalesChartProps {
  data: MonthlySalesPoint[];
}

export function MonthlySalesChart({ data }: MonthlySalesChartProps) {
  const [range, setRange] = React.useState<"12m" | "6m">("12m");
  const mounted = useHasMounted();

  const visibleData = React.useMemo(
    () => (range === "6m" ? data.slice(-6) : data),
    [data, range]
  );

  const totalRevenue = React.useMemo(
    () => visibleData.reduce((sum, item) => sum + item.sales, 0),
    [visibleData]
  );

  return (
    <Card className="h-full">
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle>Monthly Sales Overview</CardTitle>
          <CardDescription>
            Revenue vs. monthly target ({formatCurrency(totalRevenue)} total)
          </CardDescription>
        </div>

        <Tabs
          value={range}
          onValueChange={(val) => setRange(val as "12m" | "6m")}
          className="w-auto"
        >
          <TabsList>
            <TabsTrigger value="6m">6M</TabsTrigger>
            <TabsTrigger value="12m">12M</TabsTrigger>
          </TabsList>
        </Tabs>
      </CardHeader>

      <CardContent>
        <div className="mb-3 flex items-center gap-5 text-xs text-slate-500 dark:text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-indigo-600" />
            Actual Sales
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-4 border-t-2 border-dashed border-slate-400" />
            Monthly Target
          </span>
        </div>

        <div className="h-72.5 w-full">
          {!mounted ? (
            <LoadingSkeleton className="h-full w-full rounded-xl" />
          ) : (
            <ResponsiveContainer width="100%" height={290} minWidth={0}>
              <LineChart
                data={visibleData}
                margin={{ top: 8, right: 12, left: 0, bottom: 4 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="#e2e8f0"
                />
                <XAxis
                  dataKey="month"
                  tickLine={false}
                  axisLine={false}
                  tick={{ fill: "#64748b", fontSize: 12 }}
                />
                <YAxis
                  tickLine={false}
                  axisLine={false}
                  tick={{ fill: "#64748b", fontSize: 12 }}
                  tickFormatter={(value: number) => `₹${Math.round(value / 1000)}k`}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#ffffff",
                    borderColor: "#e2e8f0",
                    borderRadius: "12px",
                    boxShadow: "0 10px 15px -3px rgba(15, 23, 42, 0.08)",
                    fontSize: "12px",
                  }}
                  formatter={(value, name) => [
                    formatCurrency(Number(value ?? 0)),
                    name === "sales" ? "Actual Sales" : "Target",
                  ]}
                />
                <Line
                  type="monotone"
                  dataKey="target"
                  stroke="#94a3b8"
                  strokeWidth={2}
                  strokeDasharray="5 5"
                  dot={false}
                  activeDot={{ r: 4 }}
                />
                <Line
                  type="monotone"
                  dataKey="sales"
                  stroke="#4f46e5"
                  strokeWidth={2.75}
                  dot={{ r: 3.5, fill: "#4f46e5", strokeWidth: 2, stroke: "#ffffff" }}
                  activeDot={{ r: 5.5, fill: "#4f46e5" }}
                />
              </LineChart>
            </ResponsiveContainer>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
