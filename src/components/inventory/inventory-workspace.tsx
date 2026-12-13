"use client";
import { adminPath } from "@/lib/constants";

import * as React from "react";
import Link from "next/link";
import toast from "react-hot-toast";
import {
  AlertTriangle,
  ArrowDownUp,
  Boxes,
  Download,
  Package,
  Plus,
  Search,
  SlidersHorizontal,
} from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  EmptyState,
  Input,
  LoadingSkeleton,
  ModalDialog,
  Select,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui";
import { PageHeader } from "@/components/shared/page-header";
import { LowStockBadge } from "@/components/products/low-stock-badge";
import { useDemoStoreVersion } from "@/lib/demo-store";
import {
  adjustProductStock,
  listProducts,
  listStockMovements,
  type ProductWithRelations,
  type StockMovementWithDetails,
} from "@/lib/services/products";
import { formatCurrency, formatShortDate } from "@/lib/utils";
import { escapeCsvCell } from "@/lib/utils/security";
import type { StockStatus } from "@/types";
import type { StockMovementType } from "@/types/database";

type AdjustmentReason = "damage" | "correction" | "return" | "other";

export function InventoryWorkspace() {
  const storeVersion = useDemoStoreVersion();

  const [products, setProducts] = React.useState<ProductWithRelations[]>([]);
  const [movements, setMovements] = React.useState<StockMovementWithDetails[]>(
    []
  );
  const [loading, setLoading] = React.useState(true);

  const [tab, setTab] = React.useState<"stock" | "movements">("stock");
  const [search, setSearch] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState<"all" | StockStatus>(
    "all"
  );

  // Movement history filters
  const [movProductFilter, setMovProductFilter] = React.useState("all");
  const [movTypeFilter, setMovTypeFilter] = React.useState<
    "all" | StockMovementType
  >("all");
  const [movDateFilter, setMovDateFilter] = React.useState("");

  // Stock adjustment modal
  const [adjusting, setAdjusting] =
    React.useState<ProductWithRelations | null>(null);
  const [direction, setDirection] = React.useState<"increase" | "decrease">(
    "increase"
  );
  const [reason, setReason] = React.useState<AdjustmentReason>("correction");
  const [quantity, setQuantity] = React.useState("5");
  const [note, setNote] = React.useState("");
  const [formError, setFormError] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  React.useEffect(() => {
    let active = true;
    Promise.all([listProducts(), listStockMovements()]).then(
      ([prodRows, movRows]) => {
        if (!active) return;
        setProducts(prodRows);
        setMovements(movRows);
        setLoading(false);
      }
    );
    return () => {
      active = false;
    };
  }, [storeVersion]);

  const summary = React.useMemo(() => {
    const lowStockItems = products.filter(
      (p) => p.stockStatus === "low_stock" || p.stockStatus === "out_of_stock"
    );
    const lowStock = products.filter((p) => p.stockStatus === "low_stock").length;
    const outOfStock = products.filter(
      (p) => p.stockStatus === "out_of_stock"
    ).length;
    const stockValue = products.reduce(
      (sum, p) => sum + p.current_stock * p.purchase_price,
      0
    );
    return {
      totalProducts: products.length,
      lowStock,
      outOfStock,
      stockValue,
      lowStockItems: lowStockItems.sort(
        (a, b) => a.current_stock - b.current_stock
      ),
    };
  }, [products]);

  const filteredProducts = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      const matchesQuery =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q);
      const matchesStatus =
        statusFilter === "all" || p.stockStatus === statusFilter;
      return matchesQuery && matchesStatus;
    });
  }, [products, search, statusFilter]);

  const filteredMovements = React.useMemo(() => {
    return movements.filter((mov) => {
      const matchesProduct =
        movProductFilter === "all" || mov.product_id === movProductFilter;
      const matchesType =
        movTypeFilter === "all" || mov.movement_type === movTypeFilter;
      const matchesDate =
        !movDateFilter || mov.created_at.slice(0, 10) === movDateFilter;
      return matchesProduct && matchesType && matchesDate;
    });
  }, [movements, movProductFilter, movTypeFilter, movDateFilter]);

  const openAdjustModal = (product: ProductWithRelations) => {
    setAdjusting(product);
    setDirection("increase");
    setReason("correction");
    setQuantity("5");
    setNote("");
    setFormError(null);
  };

  const handleAdjustStock = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!adjusting) return;
    setFormError(null);

    const qtyNum = Number(quantity);
    if (!qtyNum || qtyNum <= 0) {
      setFormError("Quantity must be greater than zero.");
      return;
    }

    const delta = direction === "decrease" ? -qtyNum : qtyNum;
    if (adjusting.current_stock + delta < 0) {
      setFormError(
        `Stock cannot go negative (available: ${adjusting.current_stock} ${adjusting.unit}).`
      );
      return;
    }

    const mappedType: Extract<
      StockMovementType,
      "adjustment" | "damage" | "return"
    > =
      reason === "damage"
        ? "damage"
        : reason === "return"
          ? "return"
          : "adjustment";

    setSubmitting(true);
    try {
      await adjustProductStock({
        productId: adjusting.id,
        movementType: mappedType,
        quantityDelta: delta,
        reason,
        note: note.trim() || `${reason} (${direction})`,
      });
      toast.success(`Adjusted stock for ${adjusting.name}`);
      setAdjusting(null);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Could not adjust stock.";
      setFormError(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleExportCsv = () => {
    if (filteredProducts.length === 0) {
      toast.error("No inventory rows to export.");
      return;
    }

    const headers = [
      "Product",
      "SKU",
      "Category",
      "Supplier",
      "Current Stock",
      "Unit",
      "Reorder Level",
      "Purchase Price",
      "Stock Value",
      "Status",
    ];

    const rows = filteredProducts.map((p) => [
      p.name,
      p.sku,
      p.categoryName,
      p.supplierName,
      p.current_stock,
      p.unit,
      p.reorder_level,
      p.purchase_price.toFixed(2),
      (p.current_stock * p.purchase_price).toFixed(2),
      p.stockStatus,
    ]);

    const csv = [
      headers.map(escapeCsvCell).join(","),
      ...rows.map((r) => r.map(escapeCsvCell).join(",")),
    ].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `alphastock-inventory-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    toast.success("Inventory exported to CSV");
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Inventory & Stock Control"
        description="Monitor live stock quantities, resolve low-stock alerts, adjust stock safely, and audit movements."
        badge={
          <Badge
            variant={
              summary.lowStock + summary.outOfStock > 0 ? "warning" : "success"
            }
            dot
          >
            {summary.lowStock + summary.outOfStock} alerts
          </Badge>
        }
        actions={
          <Button
            variant="outline"
            onClick={handleExportCsv}
            leftIcon={<Download className="h-4 w-4" />}
          >
            Export CSV
          </Button>
        }
      />

      {/* Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="flex items-center justify-between p-5">
            <div>
              <p className="text-xs font-medium uppercase text-slate-500">
                Total Products
              </p>
              <p className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">
                {summary.totalProducts}
              </p>
            </div>
            <Package className="h-7 w-7 text-indigo-500" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center justify-between p-5">
            <div>
              <p className="text-xs font-medium uppercase text-slate-500">
                Total Stock Value
              </p>
              <p className="mt-1 text-2xl font-bold text-indigo-600">
                {formatCurrency(summary.stockValue)}
              </p>
            </div>
            <ArrowDownUp className="h-7 w-7 text-emerald-500" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center justify-between p-5">
            <div>
              <p className="text-xs font-medium uppercase text-slate-500">
                Low-Stock Count
              </p>
              <p className="mt-1 text-2xl font-bold text-amber-600">
                {summary.lowStock}
              </p>
            </div>
            <AlertTriangle className="h-7 w-7 text-amber-500" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center justify-between p-5">
            <div>
              <p className="text-xs font-medium uppercase text-slate-500">
                Out-of-Stock Count
              </p>
              <p className="mt-1 text-2xl font-bold text-rose-600">
                {summary.outOfStock}
              </p>
            </div>
            <Boxes className="h-7 w-7 text-rose-500" />
          </CardContent>
        </Card>
      </div>

      {/* Low-Stock Alerts Section */}
      {summary.lowStockItems.length > 0 && (
        <Card className="border-amber-200/80 dark:border-amber-900/60">
          <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-amber-600" />
                Low-Stock &amp; Out-of-Stock Alerts
              </CardTitle>
            </div>
            <Link
              href={adminPath("/purchases/new")}
              className="inline-flex h-8.5 items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 text-xs font-medium text-white shadow-2xs hover:bg-indigo-700"
            >
              <Plus className="h-3.5 w-3.5" />
              New Purchase
            </Link>
          </CardHeader>
          <CardContent>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {summary.lowStockItems.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/40"
                >
                  <div className="min-w-0">
                    <Link
                      href={adminPath(`/products/${item.id}`)}
                      className="block truncate text-sm font-semibold text-slate-900 hover:text-indigo-600 dark:text-white"
                    >
                      {item.name}
                    </Link>
                    <p className="text-xs text-slate-500">
                      {item.current_stock} / {item.reorder_level} {item.unit} ·{" "}
                      <span className="font-mono">{item.sku}</span>
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <LowStockBadge status={item.stockStatus} />
                    <Link
                      href={adminPath(`/purchases/new?productId=${item.id}`)}
                      className="inline-flex h-7 items-center rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-100 dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300"
                    >
                      Reorder
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      <Tabs
        value={tab}
        onValueChange={(v) => setTab(v as "stock" | "movements")}
      >
        <TabsList>
          <TabsTrigger value="stock">
            Stock Levels ({products.length})
          </TabsTrigger>
          <TabsTrigger value="movements">
            Stock Movement History ({movements.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="stock">
          <Card>
            <CardContent className="pt-6 space-y-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="w-full sm:max-w-sm">
                  <Input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Filter by product name or SKU..."
                    leftIcon={<Search className="h-4 w-4" />}
                  />
                </div>
                <div className="w-full sm:w-48">
                  <Select
                    value={statusFilter}
                    onChange={(e) =>
                      setStatusFilter(e.target.value as "all" | StockStatus)
                    }
                    options={[
                      { label: "All Stock States", value: "all" },
                      { label: "Out of Stock", value: "out_of_stock" },
                      { label: "Low Stock", value: "low_stock" },
                      { label: "In Stock", value: "in_stock" },
                    ]}
                  />
                </div>
              </div>

              {loading ? (
                <LoadingSkeleton className="h-60 w-full" />
              ) : filteredProducts.length === 0 ? (
                products.length === 0 ? (
                  <EmptyState
                    title="No inventory items yet"
                    description="Add your first product to track live stock levels and reorder alerts."
                    action={
                      <Link
                        href={adminPath("/products")}
                        className="inline-flex h-9.5 items-center gap-2 rounded-lg bg-indigo-600 px-4 text-sm font-medium text-white hover:bg-indigo-700"
                      >
                        <Plus className="h-4 w-4" />
                        Add Product
                      </Link>
                    }
                  />
                ) : (
                  <EmptyState
                    title="No matching inventory items"
                    description="Clear filters to see all tracked stock SKUs."
                  />
                )
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Product</TableHead>
                      <TableHead>SKU</TableHead>
                      <TableHead className="text-right">Current Stock</TableHead>
                      <TableHead className="text-right">Reorder Level</TableHead>
                      <TableHead className="text-right">Stock Value</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Action</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredProducts.map((product) => (
                      <TableRow key={product.id}>
                        <TableCell>
                          <div>
                            <Link
                              href={adminPath(`/products/${product.id}`)}
                              className="font-semibold text-slate-900 hover:text-indigo-600 dark:text-white"
                            >
                              {product.name}
                            </Link>
                            <p className="text-xs text-slate-400">
                              {product.categoryName} · {product.supplierName}
                            </p>
                          </div>
                        </TableCell>
                        <TableCell className="font-mono text-xs">
                          {product.sku}
                        </TableCell>
                        <TableCell className="text-right font-bold">
                          {product.current_stock} {product.unit}
                        </TableCell>
                        <TableCell className="text-right text-xs text-slate-500">
                          {product.reorder_level} {product.unit}
                        </TableCell>
                        <TableCell className="text-right text-xs font-medium">
                          {formatCurrency(
                            product.current_stock * product.purchase_price
                          )}
                        </TableCell>
                        <TableCell>
                          <LowStockBadge status={product.stockStatus} />
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => openAdjustModal(product)}
                            leftIcon={
                              <SlidersHorizontal className="h-3.5 w-3.5" />
                            }
                          >
                            Adjust Stock
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="movements">
          <Card>
            <CardContent className="pt-6 space-y-4">
              <div className="grid gap-3 sm:grid-cols-3">
                <Select
                  label="Filter by Product"
                  value={movProductFilter}
                  onChange={(e) => setMovProductFilter(e.target.value)}
                  options={[
                    { label: "All Products", value: "all" },
                    ...products.map((p) => ({
                      label: `${p.name} (${p.sku})`,
                      value: p.id,
                    })),
                  ]}
                />

                <Select
                  label="Movement Type"
                  value={movTypeFilter}
                  onChange={(e) =>
                    setMovTypeFilter(
                      e.target.value as "all" | StockMovementType
                    )
                  }
                  options={[
                    { label: "All Types", value: "all" },
                    { label: "Purchase (+)", value: "purchase" },
                    { label: "Sale (-)", value: "sale" },
                    { label: "Adjustment", value: "adjustment" },
                    { label: "Return (+)", value: "return" },
                    { label: "Damage (-)", value: "damage" },
                  ]}
                />

                <Input
                  label="Filter by Date"
                  type="date"
                  value={movDateFilter}
                  onChange={(e) => setMovDateFilter(e.target.value)}
                />
              </div>

              {filteredMovements.length === 0 ? (
                movements.length === 0 ? (
                  <EmptyState
                    title="No stock movements yet"
                    description="Purchases, POS sales, returns, and manual stock adjustments will appear here."
                  />
                ) : (
                  <EmptyState
                    title="No matching stock movements"
                    description="Try clearing the product, type, or date filters."
                    action={
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setMovProductFilter("all");
                          setMovTypeFilter("all");
                          setMovDateFilter("");
                        }}
                      >
                        Reset Filters
                      </Button>
                    }
                  />
                )
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Date</TableHead>
                      <TableHead>Product</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead className="text-right">Qty Change</TableHead>
                      <TableHead>Note</TableHead>
                      <TableHead>By</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredMovements.map((mov) => (
                      <TableRow key={mov.id}>
                        <TableCell className="text-xs text-slate-500 whitespace-nowrap">
                          {formatShortDate(mov.created_at)}
                        </TableCell>
                        <TableCell>
                          <p className="font-medium text-slate-900 dark:text-white">
                            {mov.productName}
                          </p>
                          <p className="font-mono text-xs text-slate-400">
                            {mov.productSku}
                          </p>
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant={
                              mov.movement_type === "purchase" ||
                              mov.movement_type === "return"
                                ? "success"
                                : mov.movement_type === "damage"
                                  ? "danger"
                                  : mov.movement_type === "sale"
                                    ? "primary"
                                    : "warning"
                            }
                          >
                            {mov.movement_type}
                          </Badge>
                        </TableCell>
                        <TableCell
                          className={`text-right font-mono font-bold ${
                            mov.quantity_change >= 0
                              ? "text-emerald-600"
                              : "text-rose-600"
                          }`}
                        >
                          {mov.quantity_change >= 0
                            ? `+${mov.quantity_change}`
                            : mov.quantity_change}
                        </TableCell>
                        <TableCell className="text-xs text-slate-600 dark:text-slate-300">
                          {mov.note ?? "—"}
                        </TableCell>
                        <TableCell className="text-xs text-slate-500">
                          {mov.userName}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Adjust Stock Modal */}
      <ModalDialog
        open={Boolean(adjusting)}
        onClose={() => setAdjusting(null)}
        title={adjusting ? `Adjust Stock · ${adjusting.name}` : "Adjust Stock"}
        description={
          adjusting
            ? `Available stock: ${adjusting.current_stock} ${adjusting.unit}`
            : undefined
        }
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setAdjusting(null)}>
              Cancel
            </Button>
            <Button type="submit" form="adjust-stock-form" isLoading={submitting}>
              Apply Adjustment
            </Button>
          </>
        }
      >
        <form
          id="adjust-stock-form"
          onSubmit={handleAdjustStock}
          className="space-y-4"
        >
          {formError && (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-700"
            >
              {formError}
            </div>
          )}

          <Select
            label="Adjustment Direction"
            value={direction}
            onChange={(e) =>
              setDirection(e.target.value as "increase" | "decrease")
            }
            options={[
              { label: "Increase Stock (+)", value: "increase" },
              { label: "Decrease Stock (-)", value: "decrease" },
            ]}
          />

          <Select
            label="Reason"
            value={reason}
            onChange={(e) => setReason(e.target.value as AdjustmentReason)}
            options={[
              { label: "Correction (Audit count)", value: "correction" },
              { label: "Damage / Spoilage", value: "damage" },
              { label: "Customer Return", value: "return" },
              { label: "Other", value: "other" },
            ]}
          />

          <Input
            label="Quantity"
            type="number"
            min="1"
            step="1"
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
            required
          />

          <Input
            label="Note"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Explain why stock is being adjusted..."
            required
          />
        </form>
      </ModalDialog>
    </div>
  );
}
