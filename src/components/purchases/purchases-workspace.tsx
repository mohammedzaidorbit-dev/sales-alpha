"use client";
import { adminPath } from "@/lib/constants";

import * as React from "react";
import Link from "next/link";
import toast from "react-hot-toast";
import {
  CalendarRange,
  ClipboardList,
  DollarSign,
  Eye,
  Plus,
  RotateCcw,
  Search,
  ShoppingBag,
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
import { useDemoStoreVersion } from "@/lib/demo-store";
import {
  cancelPurchase,
  listPurchases,
  type PurchaseWithDetails,
} from "@/lib/services/purchases";
import { listSuppliers, type SupplierWithStats } from "@/lib/services/suppliers";
import { formatCurrency } from "@/lib/utils";

type SortOption = "date_desc" | "date_asc" | "total_desc" | "total_asc";

export function PurchasesWorkspace() {
  const storeVersion = useDemoStoreVersion();

  const [purchases, setPurchases] = React.useState<PurchaseWithDetails[]>([]);
  const [suppliers, setSuppliers] = React.useState<SupplierWithStats[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const [search, setSearch] = React.useState("");
  const [supplierFilter, setSupplierFilter] = React.useState("all");
  const [statusFilter, setStatusFilter] = React.useState("all");
  const [fromDate, setFromDate] = React.useState("");
  const [toDate, setToDate] = React.useState("");
  const [sortBy, setSortBy] = React.useState<SortOption>("date_desc");
  const [pageSize, setPageSize] = React.useState(10);
  const [page, setPage] = React.useState(1);

  const [cancelling, setCancelling] =
    React.useState<PurchaseWithDetails | null>(null);
  const [isCancelling, setIsCancelling] = React.useState(false);

  React.useEffect(() => {
    let active = true;
    Promise.all([listPurchases(), listSuppliers()])
      .then(([purRows, supRows]) => {
        if (!active) return;
        setPurchases(purRows);
        setSuppliers(supRows);
        setError(null);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof Error ? err.message : "Failed to load purchases."
        );
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [storeVersion]);

  const summary = React.useMemo(() => {
    const activePurchases = purchases.filter((p) => !p.is_cancelled);
    const currentMonth = new Date().toISOString().slice(0, 7);
    const thisMonthPurchases = activePurchases.filter((p) =>
      p.purchase_date.startsWith(currentMonth)
    );
    const totalSpent = activePurchases.reduce(
      (sum, p) => sum + p.total_amount,
      0
    );
    const thisMonthSpent = thisMonthPurchases.reduce(
      (sum, p) => sum + p.total_amount,
      0
    );
    const pendingDues = activePurchases.reduce(
      (sum, p) => sum + p.due_amount,
      0
    );
    const cancelledCount = purchases.length - activePurchases.length;

    return {
      thisMonthCount: thisMonthPurchases.length,
      thisMonthSpent,
      totalSpent,
      pendingDues,
      activeCount: activePurchases.length,
      cancelledCount,
    };
  }, [purchases]);

  const filteredAndSorted = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    const filtered = purchases.filter((p) => {
      const matchesQuery =
        !q ||
        p.invoice_number.toLowerCase().includes(q) ||
        p.supplierName.toLowerCase().includes(q);
      const matchesSupplier =
        supplierFilter === "all" || p.supplier_id === supplierFilter;
      const matchesStatus =
        statusFilter === "all"
          ? true
          : statusFilter === "cancelled"
            ? p.is_cancelled
            : !p.is_cancelled && p.payment_status === statusFilter;
      const matchesFrom = !fromDate || p.purchase_date >= fromDate;
      const matchesTo = !toDate || p.purchase_date <= toDate;

      return (
        matchesQuery &&
        matchesSupplier &&
        matchesStatus &&
        matchesFrom &&
        matchesTo
      );
    });

    return [...filtered].sort((a, b) => {
      switch (sortBy) {
        case "date_desc":
          return b.purchase_date.localeCompare(a.purchase_date);
        case "date_asc":
          return a.purchase_date.localeCompare(b.purchase_date);
        case "total_desc":
          return b.total_amount - a.total_amount;
        case "total_asc":
          return a.total_amount - b.total_amount;
      }
    });
  }, [
    purchases,
    search,
    supplierFilter,
    statusFilter,
    fromDate,
    toDate,
    sortBy,
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredAndSorted.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paged = React.useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredAndSorted.slice(start, start + pageSize);
  }, [filteredAndSorted, safePage, pageSize]);

  const resetFilters = () => {
    setSearch("");
    setSupplierFilter("all");
    setStatusFilter("all");
    setFromDate("");
    setToDate("");
    setSortBy("date_desc");
    setPage(1);
  };

  const handleConfirmCancel = async () => {
    if (!cancelling) return;
    setIsCancelling(true);
    try {
      await cancelPurchase(cancelling.id, "Cancelled from purchases list");
      toast.success(
        `Purchase ${cancelling.invoice_number} cancelled and stock reversed`
      );
      setCancelling(null);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not cancel purchase."
      );
    } finally {
      setIsCancelling(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Purchase Orders"
        description="Manage supplier stock-in invoices, pending vendor dues, and purchase cancellations."
        badge={<Badge variant="primary">{summary.activeCount} active</Badge>}
        actions={
          <Link
            href={adminPath("/purchases/new")}
            className="inline-flex h-9.5 items-center gap-2 rounded-lg bg-indigo-600 px-4 text-sm font-medium text-white shadow-xs transition-colors hover:bg-indigo-700"
          >
            <Plus className="h-4 w-4" />
            New Purchase
          </Link>
        }
      />

      {/* Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="flex items-center justify-between p-5">
            <div>
              <p className="text-xs font-medium uppercase text-slate-500">
                Purchases This Month
              </p>
              <p className="mt-1 text-2xl font-bold text-indigo-600">
                {formatCurrency(summary.thisMonthSpent)}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {summary.thisMonthCount} order(s) this month
              </p>
            </div>
            <CalendarRange className="h-7 w-7 text-indigo-500" />
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex items-center justify-between p-5">
            <div>
              <p className="text-xs font-medium uppercase text-slate-500">
                Total Amount Spent
              </p>
              <p className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">
                {formatCurrency(summary.totalSpent)}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                All active purchase bills
              </p>
            </div>
            <DollarSign className="h-7 w-7 text-emerald-500" />
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex items-center justify-between p-5">
            <div>
              <p className="text-xs font-medium uppercase text-slate-500">
                Pending Supplier Dues
              </p>
              <p className="mt-1 text-2xl font-bold text-amber-600">
                {formatCurrency(summary.pendingDues)}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Outstanding payable balance
              </p>
            </div>
            <Wallet className="h-7 w-7 text-amber-500" />
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex items-center justify-between p-5">
            <div>
              <p className="text-xs font-medium uppercase text-slate-500">
                Purchase Orders
              </p>
              <p className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">
                {summary.activeCount}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {summary.cancelledCount} cancelled
              </p>
            </div>
            <ClipboardList className="h-7 w-7 text-slate-500" />
          </CardContent>
        </Card>
      </div>

      {/* Filters + Table */}
      <Card>
        <CardContent className="pt-6 space-y-4">
          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-6">
            <div className="lg:col-span-2">
              <Input
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search purchase # or supplier name..."
                leftIcon={<Search className="h-4 w-4" />}
                aria-label="Search purchases"
              />
            </div>

            <Select
              value={supplierFilter}
              onChange={(e) => {
                setSupplierFilter(e.target.value);
                setPage(1);
              }}
              aria-label="Filter by supplier"
              options={[
                { label: "All Suppliers", value: "all" },
                ...suppliers.map((s) => ({ label: s.name, value: s.id })),
              ]}
            />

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

            <div className="grid grid-cols-2 gap-2">
              <Input
                type="date"
                value={fromDate}
                onChange={(e) => {
                  setFromDate(e.target.value);
                  setPage(1);
                }}
                aria-label="From purchase date"
                title="From date"
              />
              <Input
                type="date"
                value={toDate}
                onChange={(e) => {
                  setToDate(e.target.value);
                  setPage(1);
                }}
                aria-label="To purchase date"
                title="To date"
              />
            </div>

            <Select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              aria-label="Sort purchases"
              options={[
                { label: "Date: Newest", value: "date_desc" },
                { label: "Date: Oldest", value: "date_asc" },
                { label: "Total: High–Low", value: "total_desc" },
                { label: "Total: Low–High", value: "total_asc" },
              ]}
            />
          </div>

          {error ? (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700"
            >
              {error}
            </div>
          ) : loading ? (
            <LoadingSkeleton className="h-64 w-full" />
          ) : paged.length === 0 ? (
            purchases.length === 0 ? (
              <EmptyState
                icon={<ShoppingBag className="h-6 w-6" />}
                title="No purchases yet"
                description="Create your first purchase order to restock products from a supplier."
                action={
                  <Link
                    href={adminPath("/purchases/new")}
                    className="inline-flex h-9.5 items-center gap-2 rounded-lg bg-indigo-600 px-4 text-sm font-medium text-white hover:bg-indigo-700"
                  >
                    New Purchase
                  </Link>
                }
              />
            ) : (
              <EmptyState
                icon={<ShoppingBag className="h-6 w-6" />}
                title="No matching purchase orders"
                description="Reset filters or create a new purchase order to restock inventory."
                action={
                  <div className="flex gap-2">
                    <Button variant="outline" onClick={resetFilters}>
                      Reset Filters
                    </Button>
                    <Link
                      href={adminPath("/purchases/new")}
                      className="inline-flex h-9.5 items-center gap-2 rounded-lg bg-indigo-600 px-4 text-sm font-medium text-white"
                    >
                      New Purchase
                    </Link>
                  </div>
                }
              />
            )
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Purchase #</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Supplier</TableHead>
                  <TableHead>Items</TableHead>
                  <TableHead className="text-right">Subtotal</TableHead>
                  <TableHead className="text-right">Tax</TableHead>
                  <TableHead className="text-right">Total</TableHead>
                  <TableHead>Payment Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {paged.map((pur) => (
                  <TableRow
                    key={pur.id}
                    className={pur.is_cancelled ? "opacity-65" : undefined}
                  >
                    <TableCell>
                      <Link
                        href={adminPath(`/purchases/${pur.id}`)}
                        className="font-mono text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
                      >
                        {pur.invoice_number}
                      </Link>
                    </TableCell>
                    <TableCell className="text-xs text-slate-500 whitespace-nowrap">
                      {pur.purchase_date}
                    </TableCell>
                    <TableCell>
                      {pur.supplier_id ? (
                        <Link
                          href={adminPath(`/suppliers/${pur.supplier_id}`)}
                          className="font-medium text-slate-900 hover:text-indigo-600 dark:text-white"
                        >
                          {pur.supplierName}
                        </Link>
                      ) : (
                        <span className="font-medium text-slate-700 dark:text-slate-300">
                          {pur.supplierName}
                        </span>
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge>{pur.items.length} items</Badge>
                    </TableCell>
                    <TableCell className="text-right text-xs text-slate-500">
                      {formatCurrency(pur.subtotal)}
                    </TableCell>
                    <TableCell className="text-right text-xs text-slate-500">
                      {formatCurrency(pur.tax_amount)}
                    </TableCell>
                    <TableCell className="text-right">
                      <div>
                        <p className="font-semibold text-slate-900 dark:text-white">
                          {formatCurrency(pur.total_amount)}
                        </p>
                        {!pur.is_cancelled && pur.due_amount > 0 && (
                          <p className="text-[11px] font-medium text-amber-600">
                            Due {formatCurrency(pur.due_amount)}
                          </p>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      {pur.is_cancelled ? (
                        <Badge variant="danger" dot>
                          Cancelled
                        </Badge>
                      ) : pur.payment_status === "paid" ? (
                        <Badge variant="success" dot>
                          Paid
                        </Badge>
                      ) : pur.payment_status === "partial" ? (
                        <Badge variant="warning" dot>
                          Partial
                        </Badge>
                      ) : (
                        <Badge variant="danger" dot>
                          Pending
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="inline-flex items-center gap-1">
                        <Link
                          href={adminPath(`/purchases/${pur.id}`)}
                          className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          View
                        </Link>
                        {!pur.is_cancelled && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setCancelling(pur)}
                            title="Cancel purchase"
                            aria-label={`Cancel ${pur.invoice_number}`}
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

        {filteredAndSorted.length > 0 && (
          <CardFooter className="block">
            <Pagination
              currentPage={safePage}
              totalPages={totalPages}
              onPageChange={setPage}
              totalItems={filteredAndSorted.length}
              pageSize={pageSize}
              pageSizeOptions={[10, 25, 50]}
              onPageSizeChange={(next) => {
                setPageSize(next);
                setPage(1);
              }}
            />
          </CardFooter>
        )}
      </Card>

      <ConfirmDialog
        open={Boolean(cancelling)}
        onClose={() => setCancelling(null)}
        onConfirm={handleConfirmCancel}
        isLoading={isCancelling}
        title="Cancel Purchase Order?"
        description={`Cancelling ${cancelling?.invoice_number} will mark it cancelled and deduct the received quantities from product stock (blocked if stock would go negative).`}
        confirmLabel="Cancel Purchase"
      />
    </div>
  );
}
