"use client";
import { adminPath } from "@/lib/constants";

import * as React from "react";
import { Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import toast from "react-hot-toast";
import {
  Eye,
  PackagePlus,
  Pencil,
  Power,
  Search,
  Trash2,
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
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui";
import { PageHeader } from "@/components/shared/page-header";
import { LowStockBadge } from "@/components/products/low-stock-badge";
import { ProductThumbnail } from "@/components/products/product-thumbnail";
import { ProductFormModal } from "@/components/products/product-form-modal";
import { CategoriesWorkspace } from "@/components/categories/categories-workspace";
import { useWorkspaceSession } from "@/components/auth/workspace-session-context";
import { can } from "@/lib/auth/permissions";
import { useDemoStoreVersion } from "@/lib/demo-store";
import {
  deleteProduct,
  listProducts,
  toggleProductActive,
  type ProductWithRelations,
} from "@/lib/services/products";
import { listCategories } from "@/lib/services/categories";
import { listSuppliers, type SupplierWithStats } from "@/lib/services/suppliers";
import { formatCurrency } from "@/lib/utils";
import type { CategoryRow } from "@/types/database";
import type { StockStatus } from "@/types";

type SortOption =
  | "name_asc"
  | "name_desc"
  | "price_asc"
  | "price_desc"
  | "stock_asc"
  | "stock_desc"
  | "newest"
  | "oldest";

function ProductsWorkspaceInner() {
  const searchParams = useSearchParams();
  const initialSearch = searchParams.get("search") ?? "";
  const storeVersion = useDemoStoreVersion();

  const [products, setProducts] = React.useState<ProductWithRelations[]>([]);
  const [categories, setCategories] = React.useState<CategoryRow[]>([]);
  const [suppliers, setSuppliers] = React.useState<SupplierWithStats[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [loadError, setLoadError] = React.useState<string | null>(null);

  const [activeTab, setActiveTab] = React.useState<"products" | "categories">(
    "products"
  );
  const [search, setSearch] = React.useState(initialSearch);
  const [categoryFilter, setCategoryFilter] = React.useState("all");
  const [supplierFilter, setSupplierFilter] = React.useState("all");
  const [stockFilter, setStockFilter] = React.useState<"all" | StockStatus>(
    "all"
  );
  const [activeFilter, setActiveFilter] = React.useState<
    "all" | "active" | "inactive"
  >("all");
  const [sortBy, setSortBy] = React.useState<SortOption>("name_asc");
  const [pageSize, setPageSize] = React.useState<number>(10);
  const [page, setPage] = React.useState(1);

  const [modalOpen, setModalOpen] = React.useState(false);
  const [editingProduct, setEditingProduct] =
    React.useState<ProductWithRelations | null>(null);
  const [deletingProduct, setDeletingProduct] =
    React.useState<ProductWithRelations | null>(null);

  React.useEffect(() => {
    let active = true;
    Promise.all([listProducts(), listCategories(), listSuppliers()])
      .then(([prodRows, catRows, supRows]) => {
        if (!active) return;
        setProducts(prodRows);
        setCategories(catRows);
        setSuppliers(supRows);
        setLoadError(null);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setLoadError(
          err instanceof Error ? err.message : "Failed to load products."
        );
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [storeVersion]);

  const filteredAndSorted = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    const filtered = products.filter((p) => {
      const matchesQuery =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        (p.barcode ?? "").toLowerCase().includes(q) ||
        (p.brand ?? "").toLowerCase().includes(q) ||
        (p.part_number ?? "").toLowerCase().includes(q) ||
        (p.compatible_model ?? "").toLowerCase().includes(q);
      const matchesCat =
        categoryFilter === "all" || p.category_id === categoryFilter;
      const matchesSup =
        supplierFilter === "all" || p.supplier_id === supplierFilter;
      const matchesStock =
        stockFilter === "all" || p.stockStatus === stockFilter;
      const matchesActive =
        activeFilter === "all"
          ? true
          : activeFilter === "active"
            ? p.is_active
            : !p.is_active;
      return (
        matchesQuery &&
        matchesCat &&
        matchesSup &&
        matchesStock &&
        matchesActive
      );
    });

    return [...filtered].sort((a, b) => {
      switch (sortBy) {
        case "name_asc":
          return a.name.localeCompare(b.name);
        case "name_desc":
          return b.name.localeCompare(a.name);
        case "price_asc":
          return a.selling_price - b.selling_price;
        case "price_desc":
          return b.selling_price - a.selling_price;
        case "stock_asc":
          return a.current_stock - b.current_stock;
        case "stock_desc":
          return b.current_stock - a.current_stock;
        case "newest":
          return (
            new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
          );
        case "oldest":
          return (
            new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
          );
      }
    });
  }, [
    products,
    search,
    categoryFilter,
    supplierFilter,
    stockFilter,
    activeFilter,
    sortBy,
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredAndSorted.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedProducts = React.useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredAndSorted.slice(start, start + pageSize);
  }, [filteredAndSorted, safePage, pageSize]);

  const handleToggleActive = async (product: ProductWithRelations) => {
    const nextState = !product.is_active;
    await toggleProductActive(product.id, nextState);
    toast.success(
      `${product.name} ${nextState ? "activated" : "deactivated"}`
    );
  };

  const handleConfirmDelete = async () => {
    if (!deletingProduct) return;
    await deleteProduct(deletingProduct.id);
    toast.success(`Deleted ${deletingProduct.name}`);
    setDeletingProduct(null);
  };

  const resetFilters = () => {
    setSearch("");
    setCategoryFilter("all");
    setSupplierFilter("all");
    setStockFilter("all");
    setActiveFilter("all");
    setSortBy("name_asc");
    setPage(1);
  };

  const session = useWorkspaceSession();
  const viewerRole = session.userRole;
  const canEditProducts = can(viewerRole, "update", "products");
  const canDeleteProducts = can(viewerRole, "delete", "products");
  const canSeeCost = viewerRole !== "cashier";

  return (
    <div className="space-y-6">
      <PageHeader
        title="Car Parts & Catalog"
        description="Manage spare part SKUs, brands, car model fitments, HSN codes, GST rates, and categories."
        badge={<Badge variant="primary">{products.length} parts</Badge>}
        actions={
          can(viewerRole, "create", "products") ? (
            <Button
              onClick={() => {
                setEditingProduct(null);
                setModalOpen(true);
              }}
              leftIcon={<PackagePlus className="h-4 w-4" />}
            >
              Add Product
            </Button>
          ) : undefined
        }
      />

      <Tabs
        value={activeTab}
        onValueChange={(v) => setActiveTab(v as "products" | "categories")}
      >
        <TabsList>
          <TabsTrigger value="products">
            Products ({products.length})
          </TabsTrigger>
          <TabsTrigger value="categories">
            Categories ({categories.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="products">
          <Card>
            <CardContent className="pt-6 space-y-4">
              {/* Search, Filters & Sort */}
              <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-6">
                <div className="lg:col-span-2">
                  <Input
                    value={search}
                    onChange={(e) => {
                      setSearch(e.target.value);
                      setPage(1);
                    }}
                    placeholder="Search name, SKU, brand, part #, car model..."
                    leftIcon={<Search className="h-4 w-4" />}
                    aria-label="Search products"
                  />
                </div>

                <Select
                  value={categoryFilter}
                  onChange={(e) => {
                    setCategoryFilter(e.target.value);
                    setPage(1);
                  }}
                  aria-label="Filter by category"
                  options={[
                    { label: "All Categories", value: "all" },
                    ...categories.map((c) => ({ label: c.name, value: c.id })),
                  ]}
                />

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
                  value={stockFilter}
                  onChange={(e) => {
                    setStockFilter(e.target.value as "all" | StockStatus);
                    setPage(1);
                  }}
                  aria-label="Filter by stock status"
                  options={[
                    { label: "All Stock States", value: "all" },
                    { label: "In Stock", value: "in_stock" },
                    { label: "Low Stock", value: "low_stock" },
                    { label: "Out of Stock", value: "out_of_stock" },
                  ]}
                />

                <div className="grid grid-cols-2 gap-2">
                  <Select
                    value={activeFilter}
                    onChange={(e) => {
                      setActiveFilter(
                        e.target.value as "all" | "active" | "inactive"
                      );
                      setPage(1);
                    }}
                    aria-label="Filter by active status"
                    options={[
                      { label: "All Status", value: "all" },
                      { label: "Active", value: "active" },
                      { label: "Inactive", value: "inactive" },
                    ]}
                  />

                  <Select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as SortOption)}
                    aria-label="Sort products"
                    options={[
                      { label: "Name A–Z", value: "name_asc" },
                      { label: "Name Z–A", value: "name_desc" },
                      { label: "Price: Low–High", value: "price_asc" },
                      { label: "Price: High–Low", value: "price_desc" },
                      { label: "Stock: Low–High", value: "stock_asc" },
                      { label: "Stock: High–Low", value: "stock_desc" },
                      { label: "Newest", value: "newest" },
                      { label: "Oldest", value: "oldest" },
                    ]}
                  />
                </div>
              </div>

              {loadError ? (
                <div
                  role="alert"
                  className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700"
                >
                  {loadError}
                </div>
              ) : loading ? (
                <LoadingSkeleton className="h-64 w-full" />
              ) : pagedProducts.length === 0 ? (
                products.length === 0 ? (
                  <EmptyState
                    title="No car parts yet"
                    description="Start building your spare parts catalog by adding your first product SKU."
                    action={
                      can(viewerRole, "create", "products") ? (
                        <Button
                          onClick={() => {
                            setEditingProduct(null);
                            setModalOpen(true);
                          }}
                          leftIcon={<PackagePlus className="h-4 w-4" />}
                        >
                          Add Product
                        </Button>
                      ) : undefined
                    }
                  />
                ) : (
                  <EmptyState
                    title="No products match your filters"
                    description="Try resetting your search filters or add a new product to the catalog."
                    action={
                      <Button variant="outline" onClick={resetFilters}>
                        Reset Filters
                      </Button>
                    }
                  />
                )
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Image</TableHead>
                      <TableHead>Name</TableHead>
                      <TableHead>SKU</TableHead>
                      <TableHead>Category</TableHead>
                      <TableHead>Supplier</TableHead>
                      {canSeeCost && (
                        <TableHead className="text-right">Purchase</TableHead>
                      )}
                      <TableHead className="text-right">Selling</TableHead>
                      <TableHead className="text-right">Stock</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {pagedProducts.map((product) => (
                      <TableRow
                        key={product.id}
                        className={!product.is_active ? "opacity-65" : undefined}
                      >
                        <TableCell>
                          <ProductThumbnail
                            src={product.image_url}
                            alt={product.name}
                          />
                        </TableCell>
                        <TableCell>
                          <div className="space-y-0.5">
                            <Link
                              href={adminPath(`/products/${product.id}`)}
                              className="font-semibold text-slate-900 hover:text-indigo-600 dark:text-white dark:hover:text-indigo-400"
                            >
                              {product.name}
                            </Link>
                            <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-400">
                              {product.brand && <span>{product.brand}</span>}
                              {product.part_number && <span>· Part #{product.part_number}</span>}
                              {product.compatible_model && <span>· {product.compatible_model}</span>}
                              <span>· GST {product.tax_rate}%</span>
                              {product.hsn_code && <span>· HSN {product.hsn_code}</span>}
                              {!product.is_active && (
                                <Badge variant="default">Inactive</Badge>
                              )}
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="font-mono text-xs font-medium text-indigo-600 dark:text-indigo-400">
                          {product.sku}
                        </TableCell>
                        <TableCell>
                          <Badge>{product.categoryName}</Badge>
                        </TableCell>
                        <TableCell className="text-xs text-slate-600 dark:text-slate-300">
                          {product.supplierName}
                        </TableCell>
                        {canSeeCost && (
                          <TableCell className="text-right text-xs text-slate-500">
                            {formatCurrency(product.purchase_price)}
                          </TableCell>
                        )}
                        <TableCell className="text-right font-semibold text-slate-900 dark:text-white">
                          {formatCurrency(product.selling_price)}
                        </TableCell>
                        <TableCell className="text-right font-medium whitespace-nowrap">
                          {product.current_stock} {product.unit}
                        </TableCell>
                        <TableCell>
                          <LowStockBadge status={product.stockStatus} />
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="inline-flex items-center gap-1">
                            <Link
                              href={adminPath(`/products/${product.id}`)}
                              title="View product details"
                              aria-label={`View ${product.name}`}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800"
                            >
                              <Eye className="h-3.5 w-3.5" />
                            </Link>
                            {canEditProducts && (
                              <>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => handleToggleActive(product)}
                                  title={
                                    product.is_active
                                      ? "Deactivate product"
                                      : "Activate product"
                                  }
                                  aria-label={`${product.is_active ? "Deactivate" : "Activate"} ${product.name}`}
                                  className={
                                    product.is_active
                                      ? "text-emerald-600 hover:bg-emerald-50"
                                      : "text-slate-400 hover:bg-slate-100"
                                  }
                                >
                                  <Power className="h-3.5 w-3.5" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => {
                                    setEditingProduct(product);
                                    setModalOpen(true);
                                  }}
                                  aria-label={`Edit ${product.name}`}
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                </Button>
                              </>
                            )}
                            {canDeleteProducts && (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => setDeletingProduct(product)}
                                aria-label={`Delete ${product.name}`}
                                className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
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
        </TabsContent>

        <TabsContent value="categories">
          <CategoriesWorkspace embedded />
        </TabsContent>
      </Tabs>

      <ProductFormModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        editingProduct={editingProduct}
        categories={categories}
        suppliers={suppliers}
        existingSkus={products.map((p) => ({ id: p.id, sku: p.sku }))}
      />

      <ConfirmDialog
        open={Boolean(deletingProduct)}
        onClose={() => setDeletingProduct(null)}
        onConfirm={handleConfirmDelete}
        title="Delete Product?"
        description={`Remove "${deletingProduct?.name}" from your catalog? Historical stock movement entries will remain for audit visibility.`}
        confirmLabel="Delete Product"
      />
    </div>
  );
}

export function ProductsWorkspace() {
  return (
    <Suspense fallback={<LoadingSkeleton className="h-96 w-full rounded-2xl" />}>
      <ProductsWorkspaceInner />
    </Suspense>
  );
}
