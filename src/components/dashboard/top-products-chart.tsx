"use client";

import * as React from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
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
import type { TopProductPoint } from "@/types";

interface TopProductsChartProps {
  products: TopProductPoint[];
}

export function TopProductsChart({ products }: TopProductsChartProps) {
  const [metric, setMetric] = React.useState<"unitsSold" | "revenue">(
    "unitsSold"
  );
  const mounted = useHasMounted();

  const chartData = React.useMemo(
    () =>
      products.map((item) => ({
        ...item,
        shortName:
          item.name.length > 16 ? `${item.name.slice(0, 15)}…` : item.name,
      })),
    [products]
  );

  return (
    <Card className="h-full">
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle>Top Selling Products</CardTitle>
          <CardDescription>
            Best-performing SKUs across all sales channels
          </CardDescription>
        </div>

        <Tabs
          value={metric}
          onValueChange={(val) => setMetric(val as "unitsSold" | "revenue")}
          className="w-auto"
        >
          <TabsList>
            <TabsTrigger value="unitsSold">Units</TabsTrigger>
            <TabsTrigger value="revenue">Revenue</TabsTrigger>
          </TabsList>
        </Tabs>
      </CardHeader>

      <CardContent>
        <div className="h-78.5 w-full">
          {!mounted ? (
            <LoadingSkeleton className="h-full w-full rounded-xl" />
          ) : (
            <ResponsiveContainer width="100%" height={314} minWidth={0}>
              <BarChart
                data={chartData}
                layout="vertical"
                margin={{ top: 4, right: 16, left: 8, bottom: 4 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  horizontal={false}
                  stroke="#e2e8f0"
                />
                <XAxis
                  type="number"
                  tickLine={false}
                  axisLine={false}
                  tick={{ fill: "#64748b", fontSize: 12 }}
                  tickFormatter={(val: number) =>
                    metric === "revenue" ? `₹${Math.round(val / 1000)}k` : `${val}`
                  }
                />
                <YAxis
                  type="category"
                  dataKey="shortName"
                  width={118}
                  tickLine={false}
                  axisLine={false}
                  tick={{ fill: "#334155", fontSize: 12 }}
                />
                <Tooltip
                  cursor={{ fill: "rgba(99, 102, 241, 0.06)" }}
                  contentStyle={{
                    backgroundColor: "#ffffff",
                    borderColor: "#e2e8f0",
                    borderRadius: "12px",
                    boxShadow: "0 10px 15px -3px rgba(15, 23, 42, 0.08)",
                    fontSize: "12px",
                  }}
                  formatter={(value) => [
                    metric === "revenue"
                      ? formatCurrency(Number(value ?? 0))
                      : `${value} units`,
                    metric === "revenue" ? "Revenue" : "Units Sold",
                  ]}
                />
                <Bar
                  dataKey={metric}
                  fill="#4f46e5"
                  radius={[0, 8, 8, 0]}
                  barSize={24}
                />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
