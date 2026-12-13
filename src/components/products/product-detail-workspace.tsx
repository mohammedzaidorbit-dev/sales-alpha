"use client";
import { adminPath } from "@/lib/constants";

import * as React from "react";
import Link from "next/link";
import toast from "react-hot-toast";
import {
  ArrowLeft,
  Pencil,
  Power,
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
  LoadingSkeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui";
import { LowStockBadge } from "@/components/products/low-stock-badge";
import { ProductThumbnail } from "@/components/products/product-thumbnail";
import { ProductFormModal } from "@/components/products/product-form-modal";
import { useWorkspaceSession } from "@/components/auth/workspace-session-context";
import { can } from "@/lib/auth/permissions";
import { useDemoStoreVersion } from "@/lib/demo-store";
import {
  getProductById,
  listProducts,
  listStockMovements,
  toggleProductActive,
  type ProductWithRelations,
  type StockMovementWithDetails,
} from "@/lib/services/products";
import { listCategories } from "@/lib/services/categories";
import { listSuppliers, type SupplierWithStats } from "@/lib/services/suppliers";
import { formatCurrency, formatDateTime, formatShortDate } from "@/lib/utils";
import type { CategoryRow } from "@/types/database";

export function ProductDetailWorkspace({ productId }: { productId: string }) {
  const storeVersion = useDemoStoreVersion();
  const session = useWorkspaceSession();

  const [product, setProduct] = React.useState<ProductWithRelations | null>(
    null
  );
  const [allProducts, setAllProducts] = React.useState<ProductWithRelations[]>(
    []
  );
  const [categories, setCategories] = React.useState<CategoryRow[]>([]);
  const [suppliers, setSuppliers] = React.useState<SupplierWithStats[]>([]);
  const [movements, setMovements] = React.useState<StockMovementWithDetails[]>(
    []
  );
  const [loading, setLoading] = React.useState(true);
  const [editOpen, setEditOpen] = React.useState(false);

  React.useEffect(() => {
    let active = true;
    Promise.all([
      getProductById(productId),
      listProducts(),
      listCategories(),
      listSuppliers(),
      listStockMovements(productId),
    ]).then(([found, prodRows, catRows, supRows, movRows]) => {
      if (!active) return;
      setProduct(found);
      setAllProducts(prodRows);
      setCategories(catRows);
      setSuppliers(supRows);
      setMovements(movRows);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [productId, storeVersion]);

  if (loading) {
    return <LoadingSkeleton className="h-96 w-full rounded-2xl" />;
  }

  if (!product) {
    return (
      <EmptyState
        title="Product not found"
        description="This product may have been removed from the catalog."
        action={
          <Link
            href={adminPath("/products")}
            className="inline-flex h-9.5 items-center gap-2 rounded-lg bg-indigo-600 px-4 text-sm font-medium text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Products
          </Link>
        }
      />
    );
  }

  const margin =
    product.purchase_price > 0
      ? (
          ((product.selling_price - product.purchase_price) /
            product.purchase_price) *
          100
        ).toFixed(1)
      : "—";

  const handleToggleActive = async () => {
    await toggleProductActive(product.id, !product.is_active);
    toast.success(
      `${product.name} ${product.is_active ? "deactivated" : "activated"}`
    );
  };

  const viewerRole = session.userRole;
  const canEditProduct = can(viewerRole, "update", "products");
  const canSeeCost = viewerRole !== "cashier";

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          <ProductThumbnail
            src={product.image_url}
            alt={product.name}
            size="lg"
          />
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                {product.name}
              </h1>
              <LowStockBadge status={product.stockStatus} />
              <Badge variant={product.is_active ? "success" : "default"}>
                {product.is_active ? "Active" : "Inactive"}
              </Badge>
            </div>
            <p className="mt-1 text-sm text-slate-500">
              SKU: <span className="font-mono font-medium">{product.sku}</span>
              {product.brand ? ` · Brand: ${product.brand}` : ""}
              {product.part_number ? ` · Part #: ${product.part_number}` : ""}
              {product.compatible_model ? ` · Fits: ${product.compatible_model}` : ""}
              {product.hsn_code ? ` · HSN: ${product.hsn_code}` : ""}
              {product.warranty_months ? ` · Warranty: ${product.warranty_months}m` : ""}
              {product.barcode ? ` · Barcode: ${product.barcode}` : ""} ·{" "}
              {product.categoryName}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={adminPath("/products")}
            className="inline-flex h-9.5 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <ArrowLeft className="h-4 w-4" />
            Products
          </Link>
          {canEditProduct && (
            <>
              <Button
                variant="outline"
                onClick={handleToggleActive}
                leftIcon={<Power className="h-4 w-4" />}
              >
                {product.is_active ? "Deactivate" : "Activate"}
              </Button>
              <Button
                onClick={() => setEditOpen(true)}
                leftIcon={<Pencil className="h-4 w-4" />}
              >
                Edit Product
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Metrics Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="p-5">
            <p className="text-xs uppercase text-slate-500">Current Stock</p>
            <p className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">
              {product.current_stock} {product.unit}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Reorder level: {product.reorder_level} {product.unit}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-xs uppercase text-slate-500">Selling Price</p>
            <p className="mt-1 text-2xl font-bold text-indigo-600">
              {formatCurrency(product.selling_price)}
            </p>
            {canSeeCost ? (
              <p className="mt-1 text-xs text-slate-500">
                Purchase: {formatCurrency(product.purchase_price)} ({margin}% markup)
              </p>
            ) : (
              <p className="mt-1 text-xs text-slate-500">
                Unit: {product.unit} · Tax {product.tax_rate}%
              </p>
            )}
          </CardContent>
        </Card>
        {canSeeCost && (
          <Card>
            <CardContent className="p-5">
              <p className="text-xs uppercase text-slate-500">Stock Valuation</p>
              <p className="mt-1 text-2xl font-bold text-emerald-600">
                {formatCurrency(product.current_stock * product.purchase_price)}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Tax rate: {product.tax_rate}%
              </p>
            </CardContent>
          </Card>
        )}
        <Card>
          <CardContent className="p-5">
            <p className="text-xs uppercase text-slate-500">Supplier</p>
            <p className="mt-1 text-base font-bold text-slate-900 dark:text-white">
              {product.supplierName}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Updated {formatShortDate(product.updated_at)}
            </p>
          </CardContent>
        </Card>
      </div>

      {product.description && (
        <Card>
          <CardHeader>
            <CardTitle>Product Description</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              {product.description}
            </p>
            <p className="mt-2 text-xs text-slate-400">
              Created {formatDateTime(product.created_at)}
            </p>
          </CardContent>
        </Card>
      )}

      {/* Product Stock Movement History */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Stock Movement History</CardTitle>
          <Link
            href={adminPath("/inventory")}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 hover:text-indigo-700"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            Adjust in Inventory
          </Link>
        </CardHeader>
        <CardContent>
          {movements.length === 0 ? (
            <EmptyState
              title="No stock movements yet"
              description="Purchases, POS sales, and inventory adjustments for this SKU will appear here."
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead className="text-right">Qty Change</TableHead>
                  <TableHead>Note</TableHead>
                  <TableHead>By</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {movements.map((mov) => (
                  <TableRow key={mov.id}>
                    <TableCell className="text-xs text-slate-500 whitespace-nowrap">
                      {formatShortDate(mov.created_at)}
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
                    <TableCell className="text-xs">{mov.note ?? "—"}</TableCell>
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

      <ProductFormModal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        editingProduct={product}
        categories={categories}
        suppliers={suppliers}
        existingSkus={allProducts.map((p) => ({ id: p.id, sku: p.sku }))}
      />
    </div>
  );
}
