"use client";
import { adminPath } from "@/lib/constants";

import * as React from "react";
import Link from "next/link";
import { ArrowLeft, Mail, MapPin, Phone, Truck } from "lucide-react";
import {
  Badge,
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
import { useDemoStoreVersion } from "@/lib/demo-store";
import { getProductStockStatus } from "@/lib/services/products";
import {
  getSupplierById,
  type SupplierDetailData,
} from "@/lib/services/suppliers";
import { formatCurrency } from "@/lib/utils";

export function SupplierDetailWorkspace({ supplierId }: { supplierId: string }) {
  const storeVersion = useDemoStoreVersion();
  const [detail, setDetail] = React.useState<SupplierDetailData | null>(null);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    let active = true;
    getSupplierById(supplierId).then((res) => {
      if (!active) return;
      setDetail(res);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [supplierId, storeVersion]);

  if (loading) {
    return <LoadingSkeleton className="h-96 w-full rounded-2xl" />;
  }

  if (!detail) {
    return (
      <EmptyState
        title="Supplier not found"
        description="This supplier record may have been removed."
        action={
          <Link
            href={adminPath("/suppliers")}
            className="inline-flex h-9.5 items-center gap-2 rounded-lg bg-indigo-600 px-4 text-sm font-medium text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Suppliers
          </Link>
        }
      />
    );
  }

  const { supplier, products, purchases } = detail;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3.5">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400">
            <Truck className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              {supplier.name}
            </h1>
            <p className="text-sm text-slate-500">
              {supplier.gst_number
                ? `GST: ${supplier.gst_number}`
                : "No GST registered"}
            </p>
          </div>
        </div>

        <Link
          href={adminPath("/suppliers")}
          className="inline-flex h-9.5 items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Suppliers
        </Link>
      </div>

      {/* Contact & Summary */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="sm:col-span-2">
          <CardContent className="p-5 space-y-2 text-sm text-slate-600 dark:text-slate-300">
            <p className="flex items-center gap-2">
              <Phone className="h-4 w-4 text-slate-400" />
              {supplier.phone ?? "No phone provided"}
            </p>
            <p className="flex items-center gap-2">
              <Mail className="h-4 w-4 text-slate-400" />
              {supplier.email ?? "No email provided"}
            </p>
            <p className="flex items-center gap-2">
              <MapPin className="h-4 w-4 text-slate-400" />
              {supplier.address ?? "No address provided"}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <p className="text-xs uppercase text-slate-500">Supplied Products</p>
            <p className="mt-1 text-2xl font-bold text-indigo-600">
              {supplier.productCount}
            </p>
            <p className="mt-1 text-xs text-slate-500">Active catalog SKUs</p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <p className="text-xs uppercase text-slate-500">Total Purchases</p>
            <p className="mt-1 text-2xl font-bold text-emerald-600">
              {formatCurrency(supplier.totalPurchasesAmount)}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {supplier.totalPurchasesCount} active orders · Due:{" "}
              <span className="font-semibold text-amber-600">
                {formatCurrency(supplier.totalPurchasesDue)}
              </span>
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Products from this Supplier</CardTitle>
          </CardHeader>
          <CardContent>
            {products.length === 0 ? (
              <EmptyState
                title="No products linked"
                description="Assign this supplier to products in the Products catalog."
              />
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Product</TableHead>
                    <TableHead>SKU</TableHead>
                    <TableHead className="text-right">Cost</TableHead>
                    <TableHead className="text-right">Stock</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {products.map((p) => (
                    <TableRow key={p.id}>
                      <TableCell>
                        <Link
                          href={adminPath(`/products/${p.id}`)}
                          className="font-medium text-slate-900 hover:text-indigo-600 dark:text-white"
                        >
                          {p.name}
                        </Link>
                      </TableCell>
                      <TableCell className="font-mono text-xs">{p.sku}</TableCell>
                      <TableCell className="text-right text-xs">
                        {formatCurrency(p.purchase_price)}
                      </TableCell>
                      <TableCell className="text-right font-semibold">
                        {p.current_stock} {p.unit}
                      </TableCell>
                      <TableCell>
                        <LowStockBadge status={getProductStockStatus(p)} />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Purchase Order History</CardTitle>
          </CardHeader>
          <CardContent>
            {purchases.length === 0 ? (
              <EmptyState
                title="No purchase orders recorded"
                description="Purchase bills from this vendor will appear here."
              />
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>PO Number</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead className="text-right">Total</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {purchases.map((pur) => (
                    <TableRow key={pur.id}>
                      <TableCell>
                        <Link href={adminPath(`/purchases/${pur.id}`)}>
                          <Badge variant={pur.is_cancelled ? "danger" : "primary"}>
                            {pur.invoice_number}
                          </Badge>
                        </Link>
                      </TableCell>
                      <TableCell className="text-xs text-slate-500">
                        {pur.purchase_date}
                      </TableCell>
                      <TableCell className="text-right font-semibold">
                        {formatCurrency(pur.total_amount)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
