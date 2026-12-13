"use client";
import { adminPath } from "@/lib/constants";

import * as React from "react";
import Link from "next/link";
import { AlertCircle, ArrowRight, PackagePlus } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  ModalDialog,
} from "@/components/ui";
import { LowStockBadge } from "@/components/products/low-stock-badge";
import { cn } from "@/lib/utils";
import type { LowStockAlertItem } from "@/types";

export function LowStockAlertsPanel({
  items,
  canReorder = true,
}: {
  items: LowStockAlertItem[];
  canReorder?: boolean;
}) {
  const [selectedItem, setSelectedItem] =
    React.useState<LowStockAlertItem | null>(null);

  return (
    <>
      <Card className="h-full flex flex-col">
        <CardHeader className="flex flex-row items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <CardTitle>Low-Stock Alerts</CardTitle>
              <Badge variant="danger">{items.length} attention</Badge>
            </div>
            <CardDescription className="mt-1">
              Items at or below configured reorder thresholds
            </CardDescription>
          </div>
          <Link
            href={adminPath("/inventory")}
            className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-700 dark:text-indigo-400 whitespace-nowrap"
          >
            View all
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </CardHeader>

        <CardContent className="flex-1 space-y-3">
          {items.length === 0 ? (
            <EmptyState
              icon={<PackagePlus className="h-6 w-6" />}
              title="All stock levels healthy"
              description="No active products are currently at or below their reorder level."
            />
          ) : (
          items.map((item) => {
            const ratio = Math.min(
              100,
              Math.round((item.currentStock / item.reorderLevel) * 100)
            );
            const isOut = item.status === "out_of_stock";

            return (
              <div
                key={item.id}
                className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-3.5 transition-colors hover:border-slate-300 dark:border-slate-800 dark:bg-slate-800/40"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                        {item.name}
                      </p>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      SKU: <span className="font-mono">{item.sku}</span> ·{" "}
                      {item.supplierName}
                    </p>
                  </div>
                  <LowStockBadge status={item.status} />
                </div>

                <div className="mt-3 flex items-center justify-between gap-3">
                  <div className="flex-1">
                    <div className="mb-1 flex items-center justify-between text-xs">
                      <span
                        className={cn(
                          "font-semibold",
                          isOut
                            ? "text-rose-600 dark:text-rose-400"
                            : "text-amber-700 dark:text-amber-400"
                        )}
                      >
                        {item.currentStock} {item.unit} left
                      </span>
                      <span className="text-slate-400">
                        Min: {item.reorderLevel} {item.unit}
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                      <div
                        className={cn(
                          "h-full rounded-full transition-all",
                          isOut ? "bg-rose-600" : "bg-amber-500"
                        )}
                        style={{ width: `${Math.max(ratio, isOut ? 4 : 10)}%` }}
                      />
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    {canReorder && (
                      <Link
                        href={adminPath(`/purchases/new?productId=${item.id}`)}
                        className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-indigo-600 px-3 text-xs font-medium text-white shadow-2xs transition-colors hover:bg-indigo-700"
                      >
                        <PackagePlus className="h-3.5 w-3.5" />
                        Reorder
                      </Link>
                    )}
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setSelectedItem(item)}
                    >
                      Details
                    </Button>
                  </div>
                </div>
              </div>
            );
          })
          )}
        </CardContent>
      </Card>

      <ModalDialog
        open={Boolean(selectedItem)}
        onClose={() => setSelectedItem(null)}
        title="Restock Alert Summary"
        description="Preview purchase reorder details for this low-stock product."
        footer={
          <>
            <Button variant="outline" onClick={() => setSelectedItem(null)}>
              Close
            </Button>
            <Link
              href={adminPath(`/purchases/new?productId=${selectedItem?.id ?? ""}`)}
              onClick={() => setSelectedItem(null)}
              className="inline-flex h-9.5 items-center justify-center rounded-lg bg-indigo-600 px-4 text-sm font-medium text-white hover:bg-indigo-700"
            >
              Reorder Now
            </Link>
          </>
        }
      >
        {selectedItem && (
          <div className="space-y-4 text-sm">
            <div className="flex items-start gap-3 rounded-xl bg-amber-50 p-3.5 text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <p>
                <strong>{selectedItem.name}</strong> has{" "}
                <strong>
                  {selectedItem.currentStock} {selectedItem.unit}
                </strong>{" "}
                remaining (reorder level is {selectedItem.reorderLevel}{" "}
                {selectedItem.unit}).
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 p-4 dark:border-slate-800">
              <div>
                <p className="text-xs text-slate-500">SKU</p>
                <p className="font-mono font-semibold text-slate-900 dark:text-white">
                  {selectedItem.sku}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Category</p>
                <p className="font-medium text-slate-900 dark:text-white">
                  {selectedItem.category}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Preferred Supplier</p>
                <p className="font-medium text-slate-900 dark:text-white">
                  {selectedItem.supplierName}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Suggested Order</p>
                <p className="font-semibold text-indigo-600 dark:text-indigo-400">
                  {Math.max(1, selectedItem.reorderLevel * 2 - selectedItem.currentStock)}{" "}
                  {selectedItem.unit}
                </p>
              </div>
            </div>
          </div>
        )}
      </ModalDialog>
    </>
  );
}
