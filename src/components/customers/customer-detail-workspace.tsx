"use client";
import { adminPath } from "@/lib/constants";

import * as React from "react";
import Link from "next/link";
import { ArrowLeft, Eye, Mail, MapPin, Phone, User } from "lucide-react";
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
import { InvoicePreviewModal } from "@/components/sales/invoice-preview-modal";
import { useDemoStoreVersion } from "@/lib/demo-store";
import {
  getCustomerById,
  type CustomerDetailData,
} from "@/lib/services/customers";
import type { SaleWithDetails } from "@/lib/services/sales";
import { formatCurrency, formatShortDate } from "@/lib/utils";

export function CustomerDetailWorkspace({
  customerId,
}: {
  customerId: string;
}) {
  const storeVersion = useDemoStoreVersion();
  const [detail, setDetail] = React.useState<CustomerDetailData | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [selectedSale, setSelectedSale] =
    React.useState<SaleWithDetails | null>(null);

  React.useEffect(() => {
    let active = true;
    getCustomerById(customerId).then((res) => {
      if (!active) return;
      setDetail(res);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [customerId, storeVersion]);

  if (loading) {
    return <LoadingSkeleton className="h-96 w-full rounded-2xl" />;
  }

  if (!detail) {
    return (
      <EmptyState
        title="Customer not found"
        description="This customer profile may have been deleted."
        action={
          <Link
            href={adminPath("/customers")}
            className="inline-flex h-9.5 items-center gap-2 rounded-lg bg-indigo-600 px-4 text-sm font-medium text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Customers
          </Link>
        }
      />
    );
  }

  const { customer, sales } = detail;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3.5">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400">
            <User className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              {customer.name}
            </h1>
            <p className="text-sm text-slate-500">
              {customer.lastPurchaseDate
                ? `Last purchase: ${formatShortDate(customer.lastPurchaseDate)}`
                : "No purchases yet"}
            </p>
          </div>
        </div>

        <Link
          href={adminPath("/customers")}
          className="inline-flex h-9.5 items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Customers
        </Link>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="p-5 space-y-2 text-xs text-slate-600 dark:text-slate-300">
            <p className="flex items-center gap-2">
              <Phone className="h-3.5 w-3.5 text-slate-400" />
              {customer.phone ?? "No phone"}
            </p>
            <p className="flex items-center gap-2">
              <Mail className="h-3.5 w-3.5 text-slate-400" />
              {customer.email ?? "No email"}
            </p>
            <p className="flex items-center gap-2">
              <MapPin className="h-3.5 w-3.5 text-slate-400" />
              {customer.address ?? "No address"}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <p className="text-xs uppercase text-slate-500">Total Purchases</p>
            <p className="mt-1 text-2xl font-bold text-indigo-600">
              {formatCurrency(customer.totalSpent)}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {customer.totalOrders} completed bill(s)
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <p className="text-xs uppercase text-slate-500">Last Purchase</p>
            <p className="mt-1 text-base font-bold text-slate-900 dark:text-white">
              {customer.lastPurchaseDate
                ? formatShortDate(customer.lastPurchaseDate)
                : "—"}
            </p>
            <p className="mt-1 text-xs text-slate-500">Most recent invoice</p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <p className="text-xs uppercase text-slate-500">Outstanding Due</p>
            <p
              className={`mt-1 text-2xl font-bold ${
                customer.outstandingDue > 0
                  ? "text-amber-600"
                  : "text-emerald-600"
              }`}
            >
              {formatCurrency(customer.outstandingDue)}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {customer.outstandingDue > 0 ? "Pending balance" : "All bills settled"}
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Purchase History</CardTitle>
        </CardHeader>
        <CardContent>
          {sales.length === 0 ? (
            <EmptyState
              title="No purchases yet"
              description="Invoices billed to this customer in POS will appear here."
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Invoice</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Items</TableHead>
                  <TableHead>Payment</TableHead>
                  <TableHead className="text-right">Total</TableHead>
                  <TableHead className="text-right">Due</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {sales.map((sale) => (
                  <TableRow key={sale.id}>
                    <TableCell className="font-mono text-xs font-semibold text-indigo-600">
                      {sale.invoice_number}
                    </TableCell>
                    <TableCell className="text-xs text-slate-500 whitespace-nowrap">
                      {formatShortDate(sale.sale_date)}
                    </TableCell>
                    <TableCell>
                      <Badge>{sale.items.length} items</Badge>
                    </TableCell>
                    <TableCell className="text-xs uppercase">
                      {sale.payment_method}
                    </TableCell>
                    <TableCell className="text-right font-semibold">
                      {formatCurrency(sale.total_amount)}
                    </TableCell>
                    <TableCell className="text-right text-xs font-medium text-amber-600">
                      {sale.due_amount > 0
                        ? formatCurrency(sale.due_amount)
                        : "—"}
                    </TableCell>
                    <TableCell>
                      {sale.is_cancelled ? (
                        <Badge variant="danger">Cancelled</Badge>
                      ) : sale.payment_status === "paid" ? (
                        <Badge variant="success">Paid</Badge>
                      ) : (
                        <Badge variant="warning">{sale.payment_status}</Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setSelectedSale(sale)}
                        leftIcon={<Eye className="h-3.5 w-3.5" />}
                      >
                        Invoice
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <InvoicePreviewModal
        sale={selectedSale}
        onClose={() => setSelectedSale(null)}
      />
    </div>
  );
}
