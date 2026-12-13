"use client";
import { adminPath } from "@/lib/constants";

import Link from "next/link";
import { ArrowRight, Clock, Crown, PackageX } from "lucide-react";
import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
} from "@/components/ui";
import { formatCurrency } from "@/lib/utils";
import type {
  SlowMovingProductItem,
  TopCustomerSpendItem,
} from "@/lib/services/dashboard";

export function SlowMovingProductsPanel({
  items,
  currency,
}: {
  items: SlowMovingProductItem[];
  currency: string;
}) {
  return (
    <Card className="h-full flex flex-col">
      <CardHeader className="flex flex-row items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <CardTitle>Slow-Moving Products</CardTitle>
            <Badge variant="warning">{items.length}</Badge>
          </div>
          <CardDescription className="mt-1">
            Active items with zero sales in the last 30 days
          </CardDescription>
        </div>
        <Link
          href={adminPath("/products")}
          className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-700 dark:text-indigo-400 whitespace-nowrap"
        >
          Catalog
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </CardHeader>

      <CardContent className="flex-1 space-y-2.5">
        {items.length === 0 ? (
          <EmptyState
            icon={<PackageX className="h-6 w-6" />}
            title="No slow-moving products"
            description="No idle products without sales in the last 30 days."
          />
        ) : (
          items.slice(0, 6).map((item) => (
            <div
              key={item.id}
              className="flex items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-slate-50/50 px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-800/40"
            >
              <div className="min-w-0">
                <Link
                  href={adminPath(`/products/${item.id}`)}
                  className="block truncate text-sm font-semibold text-slate-900 hover:text-indigo-600 dark:text-white dark:hover:text-indigo-400"
                >
                  {item.name}
                </Link>
                <p className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-500">
                  <Clock className="h-3 w-3 shrink-0" />
                  SKU {item.sku} ·{" "}
                  {item.lastSoldDate
                    ? `Last sold ${item.lastSoldDate}`
                    : "Never sold"}
                </p>
              </div>
              <div className="shrink-0 text-right">
                <p className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                  {item.currentStock} {item.unit}
                </p>
                {item.stockValue !== null && (
                  <p className="text-[11px] text-slate-400">
                    Value: {formatCurrency(item.stockValue, currency)}
                  </p>
                )}
              </div>
            </div>
          ))
        )}
      </CardContent>
    </Card>
  );
}

export function TopCustomersPanel({
  customers,
  currency,
}: {
  customers: TopCustomerSpendItem[];
  currency: string;
}) {
  return (
    <Card className="h-full flex flex-col">
      <CardHeader className="flex flex-row items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <CardTitle>Top Customers by Spend</CardTitle>
            <Badge variant="primary">{customers.length}</Badge>
          </div>
          <CardDescription className="mt-1">
            Highest spending accounts in the selected date window
          </CardDescription>
        </div>
        <Link
          href={adminPath("/customers")}
          className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-700 dark:text-indigo-400 whitespace-nowrap"
        >
          Customers
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </CardHeader>

      <CardContent className="flex-1 space-y-2.5">
        {customers.length === 0 ? (
          <EmptyState
            icon={<Crown className="h-6 w-6" />}
            title="No customer spend in this period"
            description="Bills recorded within the selected dates appear here."
          />
        ) : (
          customers.map((customer, index) => (
            <div
              key={customer.id}
              className="flex items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-slate-50/50 px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-800/40"
            >
              <div className="flex min-w-0 items-center gap-3">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-xs font-bold text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-300">
                  #{index + 1}
                </span>
                <div className="min-w-0">
                  {customer.id !== "walk-in" ? (
                    <Link
                      href={adminPath(`/customers/${customer.id}`)}
                      className="block truncate text-sm font-semibold text-slate-900 hover:text-indigo-600 dark:text-white dark:hover:text-indigo-400"
                    >
                      {customer.name}
                    </Link>
                  ) : (
                    <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                      {customer.name}
                    </p>
                  )}
                  <p className="text-xs text-slate-500">
                    {customer.billsCount}{" "}
                    {customer.billsCount === 1 ? "bill" : "bills"} ·{" "}
                    {customer.phone}
                  </p>
                </div>
              </div>

              <div className="shrink-0 text-right">
                <p className="text-sm font-bold text-slate-900 dark:text-white">
                  {formatCurrency(customer.totalSpent, currency)}
                </p>
                {customer.dueAmount > 0 && (
                  <p className="text-[11px] font-medium text-amber-600 dark:text-amber-400">
                    Due: {formatCurrency(customer.dueAmount, currency)}
                  </p>
                )}
              </div>
            </div>
          ))
        )}
      </CardContent>
    </Card>
  );
}
