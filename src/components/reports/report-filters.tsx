"use client";

import { Button, Card, CardContent, Input, Select } from "@/components/ui";
import type { CategoryRow, SupplierRow } from "@/types/database";
import type { ReportTabId } from "@/lib/services/reports";

export interface ReportFiltersProps {
  activeTab: ReportTabId;
  startDate: string;
  endDate: string;
  onStartDateChange: (val: string) => void;
  onEndDateChange: (val: string) => void;
  onApplyPreset: (preset: "today" | "7d" | "30d" | "month" | "all") => void;
  categoryId: string;
  onCategoryChange: (val: string) => void;
  supplierId: string;
  onSupplierChange: (val: string) => void;
  paymentMethod: string;
  onPaymentMethodChange: (val: string) => void;
  movementType: string;
  onMovementTypeChange: (val: string) => void;
  duesType: "all" | "receivables" | "payables";
  onDuesTypeChange: (val: "all" | "receivables" | "payables") => void;
  categories: CategoryRow[];
  suppliers: SupplierRow[];
}

export function ReportFilters({
  activeTab,
  startDate,
  endDate,
  onStartDateChange,
  onEndDateChange,
  onApplyPreset,
  categoryId,
  onCategoryChange,
  supplierId,
  onSupplierChange,
  paymentMethod,
  onPaymentMethodChange,
  movementType,
  onMovementTypeChange,
  duesType,
  onDuesTypeChange,
  categories,
  suppliers,
}: ReportFiltersProps) {
  const showDateRange =
    activeTab !== "stock_valuation" &&
    activeTab !== "low_stock" &&
    activeTab !== "dues";
  const showCategory =
    activeTab === "product_sales" || activeTab === "stock_valuation";
  const showSupplier = activeTab === "purchases" || activeTab === "low_stock";
  const showPaymentMethod =
    activeTab === "daily_sales" ||
    activeTab === "monthly_sales" ||
    activeTab === "customer_sales" ||
    activeTab === "cashier_sales" ||
    activeTab === "payment_methods";
  const showMovementType = activeTab === "stock_movements";
  const showDuesFilter = activeTab === "dues";

  return (
    <Card className="print:hidden">
      <CardContent className="pt-5 space-y-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
          {showDateRange ? (
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="outline" size="sm" onClick={() => onApplyPreset("today")}>
                Today
              </Button>
              <Button variant="outline" size="sm" onClick={() => onApplyPreset("7d")}>
                Last 7 Days
              </Button>
              <Button variant="outline" size="sm" onClick={() => onApplyPreset("30d")}>
                Last 30 Days
              </Button>
              <Button variant="outline" size="sm" onClick={() => onApplyPreset("month")}>
                This Month
              </Button>
              <Button variant="outline" size="sm" onClick={() => onApplyPreset("all")}>
                All Time
              </Button>
            </div>
          ) : (
            <p className="text-xs font-medium text-slate-500">
              Showing live point-in-time snapshot from current store inventory &amp; balances.
            </p>
          )}

          {showDateRange && (
            <div className="grid grid-cols-2 gap-3 sm:w-auto">
              <Input
                label="From"
                type="date"
                value={startDate}
                onChange={(e) => onStartDateChange(e.target.value)}
              />
              <Input
                label="To"
                type="date"
                value={endDate}
                onChange={(e) => onEndDateChange(e.target.value)}
              />
            </div>
          )}
        </div>

        {(showCategory ||
          showSupplier ||
          showPaymentMethod ||
          showMovementType ||
          showDuesFilter) && (
          <div className="grid grid-cols-1 gap-3 border-t border-slate-100 pt-3 sm:grid-cols-2 lg:grid-cols-4 dark:border-slate-800">
            {showCategory && (
              <Select
                label="Category Filter"
                value={categoryId}
                onChange={(e) => onCategoryChange(e.target.value)}
                options={[
                  { label: "All Categories", value: "all" },
                  ...categories.map((c) => ({ label: c.name, value: c.id })),
                ]}
              />
            )}

            {showSupplier && (
              <Select
                label="Supplier Filter"
                value={supplierId}
                onChange={(e) => onSupplierChange(e.target.value)}
                options={[
                  { label: "All Suppliers", value: "all" },
                  ...suppliers.map((s) => ({ label: s.name, value: s.id })),
                ]}
              />
            )}

            {showPaymentMethod && (
              <Select
                label="Payment Method"
                value={paymentMethod}
                onChange={(e) => onPaymentMethodChange(e.target.value)}
                options={[
                  { label: "All Payment Methods", value: "all" },
                  { label: "Cash", value: "cash" },
                  { label: "UPI", value: "upi" },
                  { label: "Card", value: "card" },
                  { label: "Bank Transfer", value: "bank_transfer" },
                  { label: "Credit", value: "credit" },
                ]}
              />
            )}

            {showMovementType && (
              <Select
                label="Movement Type"
                value={movementType}
                onChange={(e) => onMovementTypeChange(e.target.value)}
                options={[
                  { label: "All Movement Types", value: "all" },
                  { label: "Purchase", value: "purchase" },
                  { label: "Sale", value: "sale" },
                  { label: "Adjustment", value: "adjustment" },
                  { label: "Return", value: "return" },
                  { label: "Damage", value: "damage" },
                ]}
              />
            )}

            {showDuesFilter && (
              <Select
                label="Dues Type"
                value={duesType}
                onChange={(e) =>
                  onDuesTypeChange(
                    e.target.value as "all" | "receivables" | "payables"
                  )
                }
                options={[
                  { label: "All Open Dues", value: "all" },
                  { label: "Customer Receivables", value: "receivables" },
                  { label: "Supplier Payables", value: "payables" },
                ]}
              />
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
