"use client";
import { adminPath } from "@/lib/constants";

import * as React from "react";
import Link from "next/link";
import toast from "react-hot-toast";
import {
  AlertCircle,
  ArrowLeft,
  CreditCard,
  Printer,
  RotateCcw,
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui";
import { demoStore, useDemoStoreVersion } from "@/lib/demo-store";
import {
  cancelPurchase,
  getPurchaseById,
  recordPurchasePayment,
  type PurchaseWithDetails,
} from "@/lib/services/purchases";
import { formatCurrency, formatDateTime } from "@/lib/utils";

export function PurchaseDetailWorkspace({
  purchaseId,
}: {
  purchaseId: string;
}) {
  const storeVersion = useDemoStoreVersion();

  const [purchase, setPurchase] = React.useState<PurchaseWithDetails | null>(
    null
  );
  const [loading, setLoading] = React.useState(true);

  const [paymentModalOpen, setPaymentModalOpen] = React.useState(false);
  const [paymentInput, setPaymentInput] = React.useState("");
  const [paymentError, setPaymentError] = React.useState<string | null>(null);
  const [savingPayment, setSavingPayment] = React.useState(false);

  const [cancelConfirmOpen, setCancelConfirmOpen] = React.useState(false);
  const [cancelError, setCancelError] = React.useState<string | null>(null);
  const [cancelling, setCancelling] = React.useState(false);

  React.useEffect(() => {
    let active = true;
    getPurchaseById(purchaseId).then((res) => {
      if (!active) return;
      setPurchase(res);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [purchaseId, storeVersion]);

  if (loading) {
    return <LoadingSkeleton className="h-96 w-full rounded-2xl" />;
  }

  if (!purchase) {
    return (
      <EmptyState
        title="Purchase order not found"
        description="This purchase record could not be located."
        action={
          <Link
            href={adminPath("/purchases")}
            className="inline-flex h-9.5 items-center gap-2 rounded-lg bg-indigo-600 px-4 text-sm font-medium text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Purchases
          </Link>
        }
      />
    );
  }

  const { business } = demoStore.getState();

  const handleOpenPayment = () => {
    setPaymentInput(String(purchase.due_amount));
    setPaymentError(null);
    setPaymentModalOpen(true);
  };

  const handleRecordPayment = async (event: React.FormEvent) => {
    event.preventDefault();
    setPaymentError(null);
    const amount = Number(paymentInput);
    if (!amount || amount <= 0) {
      setPaymentError("Payment amount must be greater than zero.");
      return;
    }

    setSavingPayment(true);
    try {
      await recordPurchasePayment(purchase.id, amount);
      toast.success("Additional supplier payment recorded");
      setPaymentModalOpen(false);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Could not record payment.";
      setPaymentError(msg);
      toast.error(msg);
    } finally {
      setSavingPayment(false);
    }
  };

  const handleConfirmCancel = async () => {
    setCancelError(null);
    setCancelling(true);
    try {
      await cancelPurchase(purchase.id, "Cancelled from purchase detail");
      toast.success(
        `Purchase ${purchase.invoice_number} cancelled and stock reversed`
      );
      setCancelConfirmOpen(false);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Unable to cancel purchase.";
      setCancelError(msg);
      toast.error(msg);
      setCancelConfirmOpen(false);
    } finally {
      setCancelling(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="print:hidden flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href={adminPath("/purchases")}
            className="inline-flex h-9.5 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <ArrowLeft className="h-4 w-4" />
            Purchases
          </Link>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white font-mono">
            {purchase.invoice_number}
          </h1>
          {purchase.is_cancelled ? (
            <Badge variant="danger" dot>
              Cancelled
            </Badge>
          ) : purchase.payment_status === "paid" ? (
            <Badge variant="success" dot>
              Paid
            </Badge>
          ) : purchase.payment_status === "partial" ? (
            <Badge variant="warning" dot>
              Partial
            </Badge>
          ) : (
            <Badge variant="danger" dot>
              Pending
            </Badge>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            onClick={() => window.print()}
            leftIcon={<Printer className="h-4 w-4" />}
          >
            Print PO
          </Button>
          {!purchase.is_cancelled && purchase.due_amount > 0 && (
            <Button
              onClick={handleOpenPayment}
              leftIcon={<CreditCard className="h-4 w-4" />}
            >
              Record Payment
            </Button>
          )}
          {!purchase.is_cancelled && (
            <Button
              variant="danger"
              onClick={() => {
                setCancelError(null);
                setCancelConfirmOpen(true);
              }}
              leftIcon={<RotateCcw className="h-4 w-4" />}
            >
              Cancel Purchase
            </Button>
          )}
        </div>
      </div>

      {cancelError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm font-medium text-rose-700 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-300"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{cancelError}</span>
        </div>
      )}

      {/* Printable Purchase Document */}
      <Card className="print:border-none print:shadow-none">
        <CardHeader className="border-b border-slate-100 dark:border-slate-800">
          <div className="flex flex-col justify-between gap-4 sm:flex-row">
            <div className="space-y-1">
              <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
                Purchase Order / Stock-In Receipt
              </p>
              <CardTitle className="text-xl">{business.name}</CardTitle>
              {business.address && (
                <p className="text-xs text-slate-500">{business.address}</p>
              )}
              <p className="text-xs text-slate-500">
                {business.phone}{" "}
                {business.gst_number ? `· GST: ${business.gst_number}` : ""}
              </p>
            </div>

            <div className="space-y-1 text-sm sm:text-right">
              <p className="font-mono text-base font-bold text-slate-900 dark:text-white">
                {purchase.invoice_number}
              </p>
              <p className="text-xs text-slate-500">
                Purchase Date: <strong>{purchase.purchase_date}</strong>
              </p>
              <p className="text-xs text-slate-500">
                Recorded By: {purchase.createdByName}
              </p>
              <p className="text-xs text-slate-400">
                {formatDateTime(purchase.created_at)}
              </p>
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-6 pt-6">
          {/* Supplier Info + Payment Info */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 dark:border-slate-800 dark:bg-slate-800/40">
              <p className="text-xs font-semibold uppercase text-slate-400">
                Supplier Details
              </p>
              <p className="mt-1 font-semibold text-slate-900 dark:text-white">
                {purchase.supplierName}
              </p>
              {purchase.supplierPhone && (
                <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                  Phone: {purchase.supplierPhone}
                </p>
              )}
              {purchase.supplierEmail && (
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  Email: {purchase.supplierEmail}
                </p>
              )}
              {purchase.supplierGst && (
                <p className="font-mono text-xs text-slate-500">
                  GST: {purchase.supplierGst}
                </p>
              )}
              {purchase.supplierAddress && (
                <p className="mt-1 text-xs text-slate-500">
                  {purchase.supplierAddress}
                </p>
              )}
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 dark:border-slate-800 dark:bg-slate-800/40">
              <p className="text-xs font-semibold uppercase text-slate-400">
                Payment Summary
              </p>
              <div className="mt-2 space-y-1.5 text-sm">
                <div className="flex justify-between">
                  <span className="text-slate-500">Status</span>
                  <span className="font-semibold capitalize">
                    {purchase.is_cancelled
                      ? "Cancelled"
                      : purchase.payment_status}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Amount Paid</span>
                  <span className="font-semibold text-emerald-600">
                    {formatCurrency(purchase.amount_paid)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Balance Due</span>
                  <span
                    className={`font-semibold ${
                      purchase.due_amount > 0
                        ? "text-amber-600"
                        : "text-slate-700 dark:text-slate-200"
                    }`}
                  >
                    {formatCurrency(purchase.due_amount)}
                  </span>
                </div>
                {purchase.is_cancelled && purchase.cancellation_reason && (
                  <p className="pt-1 text-xs text-rose-600">
                    Reason: {purchase.cancellation_reason}
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Line Items */}
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Product</TableHead>
                <TableHead>SKU</TableHead>
                <TableHead className="text-right">Qty</TableHead>
                <TableHead className="text-right">Unit Cost</TableHead>
                <TableHead className="text-right">Tax %</TableHead>
                <TableHead className="text-right">Line Total</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {purchase.items.map((item) => (
                <TableRow key={item.id}>
                  <TableCell>
                    <Link
                      href={adminPath(`/products/${item.product_id}`)}
                      className="font-medium text-slate-900 hover:text-indigo-600 dark:text-white"
                    >
                      {item.productName}
                    </Link>
                  </TableCell>
                  <TableCell className="font-mono text-xs">
                    {item.productSku}
                  </TableCell>
                  <TableCell className="text-right">
                    {item.quantity} {item.unit}
                  </TableCell>
                  <TableCell className="text-right">
                    {formatCurrency(item.purchase_price)}
                  </TableCell>
                  <TableCell className="text-right text-xs text-slate-500">
                    {item.tax_rate}%
                  </TableCell>
                  <TableCell className="text-right font-semibold">
                    {formatCurrency(item.line_total)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>

          {/* Notes & Totals */}
          <div className="flex flex-col justify-between gap-4 border-t border-slate-200 pt-4 sm:flex-row dark:border-slate-800">
            <div className="text-xs text-slate-500">
              <p className="font-semibold uppercase text-slate-400">Notes</p>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                {purchase.notes ?? "No notes recorded."}
              </p>
            </div>

            <div className="w-full max-w-xs space-y-1.5 text-sm">
              <div className="flex justify-between text-slate-600 dark:text-slate-300">
                <span>Subtotal</span>
                <span>{formatCurrency(purchase.subtotal)}</span>
              </div>
              <div className="flex justify-between text-slate-600 dark:text-slate-300">
                <span>Tax</span>
                <span>{formatCurrency(purchase.tax_amount)}</span>
              </div>
              {purchase.discount_amount > 0 && (
                <div className="flex justify-between text-emerald-600">
                  <span>Discount</span>
                  <span>-{formatCurrency(purchase.discount_amount)}</span>
                </div>
              )}
              <div className="flex justify-between border-t border-slate-200 pt-2 text-base font-bold text-slate-900 dark:border-slate-700 dark:text-white">
                <span>Grand Total</span>
                <span className="text-indigo-600">
                  {formatCurrency(purchase.total_amount)}
                </span>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Record Additional Payment Modal */}
      <ModalDialog
        open={paymentModalOpen}
        onClose={() => setPaymentModalOpen(false)}
        title="Record Supplier Payment"
        description={`Remaining due for ${purchase.invoice_number}: ${formatCurrency(purchase.due_amount)}`}
        size="sm"
        footer={
          <>
            <Button
              variant="outline"
              onClick={() => setPaymentModalOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              form="record-payment-form"
              isLoading={savingPayment}
            >
              Save Payment
            </Button>
          </>
        }
      >
        <form
          id="record-payment-form"
          onSubmit={handleRecordPayment}
          className="space-y-4"
        >
          {paymentError && (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-700"
            >
              {paymentError}
            </div>
          )}

          <Input
            label="Payment Amount"
            type="number"
            min="0.01"
            max={purchase.due_amount}
            step="0.01"
            value={paymentInput}
            onChange={(e) => setPaymentInput(e.target.value)}
            required
          />
        </form>
      </ModalDialog>

      {/* Cancel Purchase Confirmation */}
      <ConfirmDialog
        open={cancelConfirmOpen}
        onClose={() => setCancelConfirmOpen(false)}
        onConfirm={handleConfirmCancel}
        isLoading={cancelling}
        title="Cancel Purchase Order?"
        description={`Reversing ${purchase.invoice_number} will deduct the received quantities from product stock and log adjustment stock movements. If any product stock would become negative, cancellation will be blocked.`}
        confirmLabel="Cancel Purchase"
      />
    </div>
  );
}
