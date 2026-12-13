"use client";
import { adminPath } from "@/lib/constants";

import * as React from "react";
import Link from "next/link";
import toast from "react-hot-toast";
import {
  ArrowLeft,
  Ban,
  PackageCheck,
  RotateCcw,
  User,
  Wallet,
} from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  ConfirmDialog,
  EmptyState,
  Input,
  LoadingSkeleton,
  ModalDialog,
} from "@/components/ui";
import { PageHeader } from "@/components/shared/page-header";
import { AccessDenied } from "@/components/auth/access-denied";
import { useWorkspaceSession } from "@/components/auth/workspace-session-context";
import { InvoiceDocument } from "@/components/sales/invoice-document";
import { can } from "@/lib/auth/permissions";
import { useHasMounted } from "@/hooks/use-has-mounted";
import { demoStore, useDemoStoreVersion } from "@/lib/demo-store";
import {
  cancelSale,
  getSaleById,
  recordSalePayment,
  returnSaleItems,
  type SaleWithDetails,
} from "@/lib/services/sales";
import { formatCurrency, formatDateTime } from "@/lib/utils";
import type { UserRole } from "@/types/database";

export function SaleDetailWorkspace({ saleId }: { saleId: string }) {
  const storeVersion = useDemoStoreVersion();
  const [sale, setSale] = React.useState<SaleWithDetails | null>(null);
  const [loading, setLoading] = React.useState(true);

  const [paymentModalOpen, setPaymentModalOpen] = React.useState(false);
  const [payAmount, setPayAmount] = React.useState("");
  const [savingPayment, setSavingPayment] = React.useState(false);

  const [returnModalOpen, setReturnModalOpen] = React.useState(false);
  const [returnQuantities, setReturnQuantities] = React.useState<
    Record<string, number>
  >({});
  const [returnReason, setReturnReason] = React.useState("");
  const [savingReturn, setSavingReturn] = React.useState(false);

  const [cancelDialogOpen, setCancelDialogOpen] = React.useState(false);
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
    getSaleById(saleId)
      .then((found) => {
        if (active) setSale(found);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [mounted, saleId, storeVersion]);

  const returnedQtyByItem = React.useMemo(() => {
    const map = new Map<string, number>();
    if (!sale) return map;
    for (const ret of sale.returns) {
      for (const line of ret.items) {
        map.set(
          line.sale_item_id,
          (map.get(line.sale_item_id) ?? 0) + line.quantity
        );
      }
    }
    return map;
  }, [sale]);

  const hasReturnableItems = React.useMemo(() => {
    if (!sale || sale.is_cancelled) return false;
    return sale.items.some(
      (item) => item.quantity - (returnedQtyByItem.get(item.id) ?? 0) > 0
    );
  }, [sale, returnedQtyByItem]);

  if (loading) {
    return <LoadingSkeleton className="h-96 w-full rounded-2xl" />;
  }

  if (!sale) {
    return (
      <EmptyState
        icon={<Ban className="h-6 w-6" />}
        title="Invoice not found"
        description="This sale record does not exist in the current store."
        action={
          <Link
            href={adminPath("/sales")}
            className="inline-flex h-9 items-center gap-2 rounded-lg bg-indigo-600 px-4 text-sm font-medium text-white hover:bg-indigo-700"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Sales
          </Link>
        }
      />
    );
  }

  if (viewerRole === "cashier" && sale.user_id !== viewerUserId) {
    return (
      <AccessDenied
        role={viewerRole}
        section={`invoice ${sale.invoice_number}`}
        message="Cashiers can only inspect or process returns on bills created by their own account."
      />
    );
  }

  const openPaymentModal = () => {
    setPayAmount(String(sale.due_amount));
    setPaymentModalOpen(true);
  };

  const handleRecordPayment = async (event: React.FormEvent) => {
    event.preventDefault();
    const numeric = Number(payAmount);
    if (!Number.isFinite(numeric) || numeric <= 0) {
      toast.error("Enter a payment amount greater than zero.");
      return;
    }
    setSavingPayment(true);
    try {
      const updated = await recordSalePayment(sale.id, numeric);
      setSale(updated);
      setPaymentModalOpen(false);
      toast.success(
        `Recorded ${formatCurrency(numeric, currency)} payment for ${sale.invoice_number}`
      );
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to record due payment."
      );
    } finally {
      setSavingPayment(false);
    }
  };

  const openReturnModal = () => {
    const initial: Record<string, number> = {};
    for (const item of sale.items) {
      initial[item.id] = 0;
    }
    setReturnQuantities(initial);
    setReturnReason("");
    setReturnModalOpen(true);
  };

  const estimatedReturnRefund = sale.items.reduce((sum, item) => {
    const qty = returnQuantities[item.id] ?? 0;
    if (qty <= 0 || item.quantity <= 0) return sum;
    return sum + (item.line_total / item.quantity) * qty;
  }, 0);

  const handleProcessReturn = async (event: React.FormEvent) => {
    event.preventDefault();
    const selectedLines = sale.items
      .map((item) => ({
        saleItemId: item.id,
        quantity: Number(returnQuantities[item.id] ?? 0),
      }))
      .filter((line) => line.quantity > 0);

    if (selectedLines.length === 0) {
      toast.error("Select at least one item quantity to return.");
      return;
    }

    setSavingReturn(true);
    try {
      const rec = await returnSaleItems(
        sale.id,
        selectedLines,
        returnReason.trim() || "Customer partial return"
      );
      const refreshed = await getSaleById(sale.id);
      if (refreshed) setSale(refreshed);
      setReturnModalOpen(false);
      toast.success(
        `Returned items and recorded ${formatCurrency(rec.total_refund, currency)} refund.`
      );
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to process item return."
      );
    } finally {
      setSavingReturn(false);
    }
  };

  const handleConfirmCancel = async () => {
    setCancelling(true);
    try {
      const updated = await cancelSale(
        sale.id,
        cancelReason.trim() || "Cancelled by manager/owner",
        viewerRole
      );
      setSale(updated);
      setCancelDialogOpen(false);
      setCancelReason("");
      toast.success(`Cancelled ${sale.invoice_number} and restored stock`);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to cancel sale."
      );
    } finally {
      setCancelling(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="print:hidden">
        <PageHeader
          title={`Invoice ${sale.invoice_number}`}
          description={`Issued on ${formatDateTime(sale.sale_date)} • Cashier: ${sale.cashierName}`}
          badge={
            sale.is_cancelled ? (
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
            )
          }
          actions={
            <>
              <Link
                href={adminPath("/sales")}
                className="inline-flex h-9.5 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <ArrowLeft className="h-4 w-4" />
                Back to Sales
              </Link>

              {!sale.is_cancelled && sale.due_amount > 0 && (
                <Button
                  variant="primary"
                  onClick={openPaymentModal}
                  leftIcon={<Wallet className="h-4 w-4" />}
                >
                  Record Due Payment
                </Button>
              )}

              {hasReturnableItems && (
                <Button
                  variant="outline"
                  onClick={openReturnModal}
                  leftIcon={<PackageCheck className="h-4 w-4" />}
                >
                  Return Items
                </Button>
              )}

              {!sale.is_cancelled && canCancelSales && (
                <Button
                  variant="danger"
                  onClick={() => {
                    setCancelReason("");
                    setCancelDialogOpen(true);
                  }}
                  leftIcon={<RotateCcw className="h-4 w-4" />}
                >
                  Cancel Sale
                </Button>
              )}
            </>
          }
        />
      </div>

      {/* Overview cards (hidden during print so only the invoice prints cleanly) */}
      <div className="print:hidden grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-sm">
              <User className="h-4 w-4 text-indigo-500" />
              Customer &amp; Billing
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-1.5 text-sm">
            <p className="font-semibold text-slate-900 dark:text-white">
              {sale.customer_id ? (
                <Link
                  href={adminPath(`/customers/${sale.customer_id}`)}
                  className="text-indigo-600 hover:underline dark:text-indigo-400"
                >
                  {sale.customerName}
                </Link>
              ) : (
                sale.customerName
              )}
            </p>
            <p className="text-xs text-slate-500">Phone: {sale.customerPhone}</p>
            {sale.customerAddress && (
              <p className="text-xs text-slate-500">{sale.customerAddress}</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-sm">
              <Wallet className="h-4 w-4 text-emerald-500" />
              Payment Breakdown
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-1.5 text-sm">
            <div className="flex justify-between">
              <span className="text-slate-500">Grand Total</span>
              <span className="font-semibold text-slate-900 dark:text-white">
                {formatCurrency(sale.total_amount, currency)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Amount Paid</span>
              <span className="font-medium text-emerald-600 dark:text-emerald-400">
                {formatCurrency(sale.amount_paid, currency)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Outstanding Due</span>
              <span
                className={
                  sale.due_amount > 0
                    ? "font-semibold text-amber-600 dark:text-amber-400"
                    : "font-medium text-slate-500"
                }
              >
                {formatCurrency(sale.due_amount, currency)}
              </span>
            </div>
            {sale.refundedTotal > 0 && (
              <div className="flex justify-between">
                <span className="text-slate-500">Returned / Refunded</span>
                <span className="font-semibold text-rose-600 dark:text-rose-400">
                  {formatCurrency(sale.refundedTotal, currency)}
                </span>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-sm">
              <PackageCheck className="h-4 w-4 text-amber-500" />
              Returns &amp; Notes
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-xs text-slate-600 dark:text-slate-300">
            <p>{sale.notes || "No special billing notes recorded."}</p>
            {sale.returns.length > 0 && (
              <div className="space-y-1.5 border-t border-slate-100 pt-2 dark:border-slate-800">
                <p className="font-semibold text-slate-800 dark:text-slate-200">
                  Return History ({sale.returns.length})
                </p>
                {sale.returns.map((ret) => (
                  <div
                    key={ret.id}
                    className="rounded-lg bg-slate-50 px-2.5 py-1.5 dark:bg-slate-800/60"
                  >
                    <div className="flex justify-between font-medium">
                      <span>{formatDateTime(ret.created_at)}</span>
                      <span className="text-rose-600 dark:text-rose-400">
                        {formatCurrency(ret.total_refund, currency)}
                      </span>
                    </div>
                    <p className="text-slate-500">{ret.reason}</p>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Printable Invoice View */}
      <InvoiceDocument sale={sale} showControls />

      {/* Record Due Payment Modal */}
      <ModalDialog
        open={paymentModalOpen}
        onClose={() => setPaymentModalOpen(false)}
        title={`Collect Due · ${sale.invoice_number}`}
        size="sm"
      >
        <form onSubmit={handleRecordPayment} className="space-y-4">
          <div className="rounded-xl bg-amber-50/70 p-3 text-xs text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
            Remaining balance:{" "}
            <strong className="font-semibold">
              {formatCurrency(sale.due_amount, currency)}
            </strong>
          </div>
          <Input
            label="Payment Received"
            type="number"
            min="0.01"
            max={sale.due_amount}
            step="0.01"
            value={payAmount}
            onChange={(e) => setPayAmount(e.target.value)}
            required
          />
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setPaymentModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" isLoading={savingPayment}>
              Save Payment
            </Button>
          </div>
        </form>
      </ModalDialog>

      {/* Partial Item Return Modal */}
      <ModalDialog
        open={returnModalOpen}
        onClose={() => setReturnModalOpen(false)}
        title={`Return Items · ${sale.invoice_number}`}
        size="lg"
      >
        <form onSubmit={handleProcessReturn} className="space-y-4">
          <div className="space-y-2.5">
            {sale.items.map((item) => {
              const prevReturned = returnedQtyByItem.get(item.id) ?? 0;
              const maxQty = Math.max(item.quantity - prevReturned, 0);
              const val = returnQuantities[item.id] ?? 0;
              return (
                <div
                  key={item.id}
                  className="flex flex-col gap-2 rounded-xl border border-slate-200 p-3 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800"
                >
                  <div>
                    <p className="text-sm font-medium text-slate-900 dark:text-white">
                      {item.product_name}
                    </p>
                    <p className="text-xs text-slate-500">
                      Sold: {item.quantity} • Already returned: {prevReturned} •{" "}
                      Returnable: {maxQty}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <label className="text-xs text-slate-500">Return Qty:</label>
                    <input
                      type="number"
                      min={0}
                      max={maxQty}
                      disabled={maxQty <= 0}
                      value={val}
                      onChange={(e) => {
                        const raw = Math.max(
                          0,
                          Math.min(maxQty, Math.floor(Number(e.target.value) || 0))
                        );
                        setReturnQuantities((prev) => ({
                          ...prev,
                          [item.id]: raw,
                        }));
                      }}
                      className="h-9 w-20 rounded-lg border border-slate-200 bg-white px-2.5 text-center text-sm font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <Input
            label="Return Reason"
            value={returnReason}
            onChange={(e) => setReturnReason(e.target.value)}
            placeholder="e.g., Defective packaging, customer changed mind"
          />

          <div className="flex items-center justify-between rounded-xl bg-slate-50 px-4 py-3 text-sm dark:bg-slate-800/60">
            <span className="font-medium text-slate-600 dark:text-slate-300">
              Refund / Credit Value
            </span>
            <span className="text-base font-bold text-rose-600 dark:text-rose-400">
              {formatCurrency(estimatedReturnRefund, currency)}
            </span>
          </div>

          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setReturnModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" isLoading={savingReturn}>
              Confirm Return &amp; Restore Stock
            </Button>
          </div>
        </form>
      </ModalDialog>

      {/* Cancel Sale ConfirmDialog */}
      <ConfirmDialog
        open={cancelDialogOpen}
        onClose={() => {
          setCancelDialogOpen(false);
          setCancelReason("");
        }}
        onConfirm={handleConfirmCancel}
        title={`Cancel ${sale.invoice_number}?`}
        description="This restores unreturned stock quantities, logs return stock movements, reverses unpaid customer dues, and permanently marks the bill cancelled."
        confirmLabel="Confirm Cancel Sale"
        isLoading={cancelling}
      >
        <Input
          label="Cancellation Reason"
          value={cancelReason}
          onChange={(e) => setCancelReason(e.target.value)}
          placeholder="e.g., Duplicate entry / customer cancelled order"
        />
      </ConfirmDialog>
    </div>
  );
}
