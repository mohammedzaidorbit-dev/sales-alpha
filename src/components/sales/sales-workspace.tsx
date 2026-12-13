"use client";
import { adminPath } from "@/lib/constants";

import * as React from "react";
import Link from "next/link";
import toast from "react-hot-toast";
import {
  Banknote,
  Calendar,
  Download,
  ExternalLink,
  Eye,
  Plus,
  Receipt,
  RotateCcw,
  Search,
  ShieldCheck,
  TrendingUp,
  Wallet,
} from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardFooter,
  ConfirmDialog,
  EmptyState,
  Input,
  LoadingSkeleton,
  Pagination,
  Select,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui";
import { PageHeader } from "@/components/shared/page-header";
import { InvoicePreviewModal } from "@/components/sales/invoice-preview-modal";
import { useWorkspaceSession } from "@/components/auth/workspace-session-context";
import { can } from "@/lib/auth/permissions";
import { useHasMounted } from "@/hooks/use-has-mounted";
import { demoStore, useDemoStoreVersion } from "@/lib/demo-store";
import {
  cancelSale,
  listSales,
  type SaleWithDetails,
} from "@/lib/services/sales";
import { formatCurrency, formatDateTime } from "@/lib/utils";
import { escapeCsvCell } from "@/lib/utils/security";
import type { UserRole } from "@/types/database";

type SortKey = "date_desc" | "date_asc" | "total_desc" | "total_asc";

export function SalesWorkspace() {
  const storeVersion = useDemoStoreVersion();
  const [sales, setSales] = React.useState<SaleWithDetails[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [loadError, setLoadError] = React.useState<string | null>(null);

  const [search, setSearch] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState("all");
  const [methodFilter, setMethodFilter] = React.useState("all");
  const [cashierFilter, setCashierFilter] = React.useState("all");
  const [fromDate, setFromDate] = React.useState("");
  const [toDate, setToDate] = React.useState("");
  const [sortBy, setSortBy] = React.useState<SortKey>("date_desc");
  const [page, setPage] = React.useState(1);
  const [pageSize, setPageSize] = React.useState(10);

  const [selectedSale, setSelectedSale] =
    React.useState<SaleWithDetails | null>(null);
  const [cancellingSale, setCancellingSale] =
    React.useState<SaleWithDetails | null>(null);
  const [cancelReason, setCancelReason] = React.useState("");
  const [cancelling, setCancelling] = React.useState(false);

  const mounted = useHasMounted();
  const state = mounted ? demoStore.getState() : null;
  const session = useWorkspaceSession();
  const viewerRole: UserRole = session.userRole;
  const viewerUserId = session.userId;
  const canCancelSales = can(viewerRole, "update", "sales");
  const currency = state?.business.currency || "INR";

  React.useEffect(() => {
    if (!mounted) return;
    let active = true;
    listSales({ viewerRole, viewerUserId })
      .then((rows) => {
        if (active) {
          setSales(rows);
          setLoadError(null);
        }
      })
      .catch((err) => {
        if (active) {
          setLoadError(
            err instanceof Error ? err.message : "Failed to load sales history."
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [mounted, storeVersion, viewerRole, viewerUserId]);

  const cashierOptions = React.useMemo(() => {
    const map = new Map<string, string>();
    for (const s of sales) {
      if (s.user_id) {
        map.set(s.user_id, s.cashierName);
      }
    }
    return Array.from(map.entries()).map(([value, label]) => ({
      value,
      label,
    }));
  }, [sales]);

  const summary = React.useMemo(() => {
    const todayStr = new Date().toISOString().slice(0, 10);
    const demoTodayStr = "2026-12-08";
    const thisMonth = todayStr.slice(0, 7);
    const demoMonth = "2026-12";

    const activeSales = sales.filter((s) => !s.is_cancelled);
    const todaySales = activeSales.filter((s) => {
      const d = s.sale_date.slice(0, 10);
      return d === todayStr || d === demoTodayStr;
    });
    const monthSales = activeSales.filter((s) => {
      const m = s.sale_date.slice(0, 7);
      return m === thisMonth || m === demoMonth;
    });

    const todayTotal = todaySales.reduce((acc, s) => acc + s.total_amount, 0);
    const monthTotal = monthSales.reduce((acc, s) => acc + s.total_amount, 0);
    const pendingDues = activeSales.reduce((acc, s) => acc + s.due_amount, 0);
    const dueBillsCount = activeSales.filter((s) => s.due_amount > 0).length;

    return {
      todayTotal,
      todayCount: todaySales.length,
      monthTotal,
      monthCount: monthSales.length,
      totalBills: activeSales.length,
      cancelledBills: sales.length - activeSales.length,
      pendingDues,
      dueBillsCount,
    };
  }, [sales]);

  const filtered = React.useMemo(() => {
    const query = search.trim().toLowerCase();
    const list = sales.filter((sale) => {
      const matchesStatus =
        statusFilter === "all" ||
        (statusFilter === "cancelled"
          ? sale.is_cancelled
          : !sale.is_cancelled && sale.payment_status === statusFilter);
      const matchesMethod =
        methodFilter === "all" || sale.payment_method === methodFilter;
      const matchesCashier =
        cashierFilter === "all" || sale.user_id === cashierFilter;

      const saleDay = sale.sale_date.slice(0, 10);
      const matchesFrom = !fromDate || saleDay >= fromDate;
      const matchesTo = !toDate || saleDay <= toDate;

      const matchesSearch =
        !query ||
        sale.invoice_number.toLowerCase().includes(query) ||
        sale.customerName.toLowerCase().includes(query) ||
        sale.customerPhone.toLowerCase().includes(query) ||
        sale.cashierName.toLowerCase().includes(query);

      return (
        matchesStatus &&
        matchesMethod &&
        matchesCashier &&
        matchesFrom &&
        matchesTo &&
        matchesSearch
      );
    });

    return list.sort((a, b) => {
      switch (sortBy) {
        case "date_asc":
          return (
            new Date(a.sale_date).getTime() - new Date(b.sale_date).getTime()
          );
        case "total_desc":
          return b.total_amount - a.total_amount;
        case "total_asc":
          return a.total_amount - b.total_amount;
        case "date_desc":
        default:
          return (
            new Date(b.sale_date).getTime() - new Date(a.sale_date).getTime()
          );
      }
    });
  }, [
    sales,
    search,
    statusFilter,
    methodFilter,
    cashierFilter,
    fromDate,
    toDate,
    sortBy,
  ]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paged = filtered.slice(
    (safePage - 1) * pageSize,
    safePage * pageSize
  );

  const hasFilters =
    Boolean(search) ||
    statusFilter !== "all" ||
    methodFilter !== "all" ||
    cashierFilter !== "all" ||
    Boolean(fromDate) ||
    Boolean(toDate);

  const clearFilters = () => {
    setSearch("");
    setStatusFilter("all");
    setMethodFilter("all");
    setCashierFilter("all");
    setFromDate("");
    setToDate("");
    setPage(1);
  };

  const handleConfirmCancel = async () => {
    if (!cancellingSale) return;
    setCancelling(true);
    try {
      await cancelSale(
        cancellingSale.id,
        cancelReason.trim() || "Cancelled from Sales list",
        viewerRole
      );
      toast.success(
        `Cancelled ${cancellingSale.invoice_number} and restored stock`
      );
      setCancellingSale(null);
      setCancelReason("");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to cancel sale");
    } finally {
      setCancelling(false);
    }
  };

  const handleExportCsv = () => {
    if (filtered.length === 0) {
      toast.error("No sales rows to export.");
      return;
    }

    const headers = [
      "Invoice Number",
      "Date",
      "Customer",
      "Phone",
      "Items Count",
      "Subtotal",
      "Discount",
      "Tax",
      "Total",
      "Paid",
      "Due",
      "Payment Method",
      "Status",
      "Cashier",
    ];
    const rows = filtered.map((sale) => [
      sale.invoice_number,
      sale.sale_date,
      sale.customerName,
      sale.customerPhone,
      sale.items.length,
      sale.subtotal.toFixed(2),
      sale.discount_amount.toFixed(2),
      sale.tax_amount.toFixed(2),
      sale.total_amount.toFixed(2),
      sale.amount_paid.toFixed(2),
      sale.due_amount.toFixed(2),
      sale.payment_method.toUpperCase(),
      sale.is_cancelled ? "CANCELLED" : sale.payment_status.toUpperCase(),
      sale.cashierName,
    ]);

    const csvContent = [
      headers.map(escapeCsvCell).join(","),
      ...rows.map((r) => r.map(escapeCsvCell).join(",")),
    ].join("\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `alphastock-sales-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`Exported ${filtered.length} sales records to CSV`);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Sales & Invoices"
        description="Review POS bills, filter by status or payment method, export records, or open detailed invoice actions."
        badge={
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="primary">{filtered.length} bills</Badge>
            {viewerRole === "cashier" && (
              <Badge variant="warning" dot>
                <ShieldCheck className="h-3 w-3" />
                Cashier View · Own Bills Only
              </Badge>
            )}
          </div>
        }
        actions={
          <>
            <Button
              variant="outline"
              onClick={handleExportCsv}
              leftIcon={<Download className="h-4 w-4" />}
            >
              Export CSV
            </Button>
            <Link
              href={adminPath("/pos")}
              className="inline-flex h-9.5 items-center gap-2 rounded-lg bg-indigo-600 px-4 text-sm font-medium text-white shadow-xs transition-colors hover:bg-indigo-700"
            >
              <Plus className="h-4 w-4" />
              New POS Bill
            </Link>
          </>
        }
      />

      {/* Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Today&apos;s Sales
              </p>
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400">
                <Banknote className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
              {formatCurrency(summary.todayTotal, currency)}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {summary.todayCount} active{" "}
              {summary.todayCount === 1 ? "bill" : "bills"} today
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
                This Month&apos;s Sales
              </p>
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400">
                <Calendar className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
              {formatCurrency(summary.monthTotal, currency)}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {summary.monthCount} active bills this month
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Number of Bills
              </p>
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                <Receipt className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
              {summary.totalBills}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {summary.cancelledBills > 0
                ? `${summary.cancelledBills} cancelled excluded`
                : "All active invoices"}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Pending Dues
              </p>
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400">
                <Wallet className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-2 text-2xl font-bold text-amber-600 dark:text-amber-400">
              {formatCurrency(summary.pendingDues, currency)}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Across {summary.dueBillsCount}{" "}
              {summary.dueBillsCount === 1 ? "invoice" : "invoices"}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Filters & Table */}
      <Card>
        <CardContent className="pt-6 space-y-4">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-6">
            <div className="xl:col-span-2">
              <Input
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search invoice # or customer name..."
                leftIcon={<Search className="h-4 w-4" />}
              />
            </div>

            <Select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              aria-label="Filter by payment status"
              options={[
                { label: "All Statuses", value: "all" },
                { label: "Paid", value: "paid" },
                { label: "Partial", value: "partial" },
                { label: "Pending", value: "pending" },
                { label: "Cancelled", value: "cancelled" },
              ]}
            />

            <Select
              value={methodFilter}
              onChange={(e) => {
                setMethodFilter(e.target.value);
                setPage(1);
              }}
              aria-label="Filter by payment method"
              options={[
                { label: "All Methods", value: "all" },
                { label: "Cash", value: "cash" },
                { label: "UPI", value: "upi" },
                { label: "Card", value: "card" },
                { label: "Bank Transfer", value: "bank_transfer" },
                { label: "Credit", value: "credit" },
              ]}
            />

            {viewerRole !== "cashier" && (
              <Select
                value={cashierFilter}
                onChange={(e) => {
                  setCashierFilter(e.target.value);
                  setPage(1);
                }}
                aria-label="Filter by cashier"
                options={[
                  { label: "All Cashiers", value: "all" },
                  ...cashierOptions,
                ]}
              />
            )}

            <Select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortKey)}
              aria-label="Sort invoices"
              options={[
                { label: "Newest First", value: "date_desc" },
                { label: "Oldest First", value: "date_asc" },
                { label: "Highest Total", value: "total_desc" },
                { label: "Lowest Total", value: "total_asc" },
              ]}
            />
          </div>

          <div className="flex flex-wrap items-end gap-3">
            <div className="w-full sm:w-44">
              <Input
                label="From Date"
                type="date"
                value={fromDate}
                onChange={(e) => {
                  setFromDate(e.target.value);
                  setPage(1);
                }}
              />
            </div>
            <div className="w-full sm:w-44">
              <Input
                label="To Date"
                type="date"
                value={toDate}
                onChange={(e) => {
                  setToDate(e.target.value);
                  setPage(1);
                }}
              />
            </div>
            {hasFilters && (
              <Button variant="ghost" size="sm" onClick={clearFilters}>
                Clear filters
              </Button>
            )}
          </div>

          {loadError ? (
            <EmptyState
              icon={<TrendingUp className="h-6 w-6 text-rose-500" />}
              title="Unable to load sales"
              description={loadError}
            />
          ) : loading ? (
            <LoadingSkeleton className="h-64 w-full" />
          ) : paged.length === 0 ? (
            sales.length === 0 ? (
              <EmptyState
                icon={<TrendingUp className="h-6 w-6" />}
                title="No sales yet"
                description="Create your first invoice from POS to track bills, dues, and revenue."
                action={
                  <Link
                    href={adminPath("/pos")}
                    className="inline-flex h-9.5 items-center gap-2 rounded-lg bg-indigo-600 px-4 text-sm font-medium text-white hover:bg-indigo-700"
                  >
                    <Plus className="h-4 w-4" />
                    New POS Bill
                  </Link>
                }
              />
            ) : (
              <EmptyState
                icon={<TrendingUp className="h-6 w-6" />}
                title="No matching invoices"
                description="Create a new bill from POS or clear your active filters."
              />
            )
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Invoice #</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Customer</TableHead>
                  <TableHead>Items</TableHead>
                  <TableHead className="text-right">Total</TableHead>
                  <TableHead>Method</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Cashier</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {paged.map((sale) => (
                  <TableRow key={sale.id}>
                    <TableCell>
                      <Link
                        href={adminPath(`/sales/${sale.id}`)}
                        className="font-mono text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
                      >
                        {sale.invoice_number}
                      </Link>
                    </TableCell>
                    <TableCell className="text-xs text-slate-500 whitespace-nowrap">
                      {formatDateTime(sale.sale_date)}
                    </TableCell>
                    <TableCell>
                      <div>
                        <p className="font-medium text-slate-900 dark:text-white">
                          {sale.customerName}
                        </p>
                        <p className="text-xs text-slate-400">
                          {sale.customerPhone}
                        </p>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge>{sale.items.length} lines</Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <p className="font-semibold text-slate-900 dark:text-white">
                        {formatCurrency(sale.total_amount, currency)}
                      </p>
                      {sale.due_amount > 0 && !sale.is_cancelled && (
                        <p className="text-[11px] font-medium text-amber-600 dark:text-amber-400">
                          Due: {formatCurrency(sale.due_amount, currency)}
                        </p>
                      )}
                      {sale.refundedTotal > 0 && (
                        <p className="text-[11px] text-rose-500">
                          Refunded: {formatCurrency(sale.refundedTotal, currency)}
                        </p>
                      )}
                    </TableCell>
                    <TableCell className="text-xs font-semibold uppercase text-slate-600 dark:text-slate-300">
                      {sale.payment_method}
                    </TableCell>
                    <TableCell>
                      {sale.is_cancelled ? (
                        <Badge variant="danger" dot>
                          Cancelled
                        </Badge>
                      ) : sale.payment_status === "paid" ? (
                        <Badge variant="success" dot>
                          Paid
                        </Badge>
                      ) : (
                        <Badge variant="warning" dot>
                          {sale.payment_status}
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-xs text-slate-600 dark:text-slate-300">
                      {sale.cashierName}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="inline-flex items-center gap-1">
                        <Link
                          href={adminPath(`/sales/${sale.id}`)}
                          className="inline-flex h-8 items-center gap-1 rounded-lg px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                          title="Open sale details"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                          Detail
                        </Link>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setSelectedSale(sale)}
                          leftIcon={<Eye className="h-3.5 w-3.5" />}
                        >
                          Invoice
                        </Button>
                        {!sale.is_cancelled && canCancelSales && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              setCancelReason("");
                              setCancellingSale(sale);
                            }}
                            aria-label={`Cancel ${sale.invoice_number}`}
                            title="Cancel sale"
                            className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>

        {filtered.length > 0 && (
          <CardFooter className="block">
            <Pagination
              currentPage={safePage}
              totalPages={totalPages}
              onPageChange={setPage}
              totalItems={filtered.length}
              pageSize={pageSize}
              pageSizeOptions={[10, 25, 50]}
              onPageSizeChange={(size) => {
                setPageSize(size);
                setPage(1);
              }}
            />
          </CardFooter>
        )}
      </Card>

      <InvoicePreviewModal
        sale={selectedSale}
        onClose={() => setSelectedSale(null)}
      />

      <ConfirmDialog
        open={Boolean(cancellingSale)}
        onClose={() => {
          setCancellingSale(null);
          setCancelReason("");
        }}
        onConfirm={handleConfirmCancel}
        title={`Cancel ${cancellingSale?.invoice_number ?? "sale"}?`}
        description="Cancelling will restore remaining sold stock, insert return stock movements, reverse any unpaid customer due, and mark this invoice as cancelled."
        confirmLabel="Confirm Cancellation"
        isLoading={cancelling}
      >
        <Input
          label="Cancellation Reason"
          value={cancelReason}
          onChange={(e) => setCancelReason(e.target.value)}
          placeholder="e.g., Customer returned bill / wrong entry"
        />
      </ConfirmDialog>
    </div>
  );
}
