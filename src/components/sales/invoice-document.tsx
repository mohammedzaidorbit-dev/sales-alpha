"use client";

import * as React from "react";
import { Download, FileText, Printer, Receipt } from "lucide-react";
import {
  Badge,
  Button,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui";
import { Logo } from "@/components/shared/logo";
import { getIndianStateCode } from "@/lib/constants";
import { demoStore } from "@/lib/demo-store";
import { computeGstSplit, numberToIndianRupeesWords } from "@/lib/utils/gst";
import { downloadInvoicePdf } from "@/lib/utils/invoice-pdf";
import { cn, formatCurrency, formatDateTime } from "@/lib/utils";
import type { SaleWithDetails } from "@/lib/services/sales";

interface InvoiceDocumentProps {
  sale: SaleWithDetails;
  showControls?: boolean;
}

export function InvoiceDocument({
  sale,
  showControls = true,
}: InvoiceDocumentProps) {
  const { business, settings } = demoStore.getState();
  const [layout, setLayout] = React.useState<"a4" | "thermal">(
    settings.defaultReceiptSize ?? "a4"
  );
  const currency = business.currency || "INR";

  const businessName = business.name?.trim() || "AlphaStock Auto Parts";
  const businessState = business.state || "Karnataka";
  const businessStateCode =
    business.state_code || getIndianStateCode(businessState);
  const locationLine = [
    business.city || "Hubli",
    `${businessState} (${businessStateCode})`,
    business.pincode ? `- ${business.pincode}` : "",
  ]
    .filter(Boolean)
    .join(", ")
    .replace(", - ", " - ");

  const gstSplit = computeGstSplit(
    sale.tax_amount,
    businessState,
    sale.customerState || businessState
  );
  const taxableValue = Number(
    Math.max(sale.subtotal - sale.discount_amount, 0).toFixed(2)
  );
  const amountInWords = numberToIndianRupeesWords(sale.total_amount);

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadPdf = () => {
    downloadInvoicePdf(sale, business, layout);
  };

  return (
    <div className="space-y-4">
      {showControls && (
        <div className="print:hidden flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/80 px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-800/40">
          <div className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white p-1 dark:border-slate-700 dark:bg-slate-900">
            <button
              type="button"
              onClick={() => setLayout("a4")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                layout === "a4"
                  ? "bg-indigo-600 text-white"
                  : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
              )}
            >
              <FileText className="h-3.5 w-3.5" />
              A4 Tax Invoice
            </button>
            <button
              type="button"
              onClick={() => setLayout("thermal")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                layout === "thermal"
                  ? "bg-indigo-600 text-white"
                  : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
              )}
            >
              <Receipt className="h-3.5 w-3.5" />
              80mm Thermal
            </button>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={handleDownloadPdf}
              leftIcon={<Download className="h-3.5 w-3.5" />}
            >
              Download PDF
            </Button>
            <Button
              size="sm"
              onClick={handlePrint}
              leftIcon={<Printer className="h-3.5 w-3.5" />}
            >
              Print Invoice
            </Button>
          </div>
        </div>
      )}

      {layout === "thermal" ? (
        /* 80mm Thermal Receipt Layout */
        <div className="print-only-container mx-auto w-full max-w-[320px] rounded-xl border border-slate-200 bg-white p-4 font-mono text-xs text-slate-900 shadow-xs">
          <div className="text-center space-y-1 border-b border-dashed border-slate-300 pb-3">
            <p className="text-sm font-bold uppercase">{businessName}</p>
            {business.address && (
              <p className="text-[11px] text-slate-600">{business.address}</p>
            )}
            <p className="text-[11px] text-slate-600">{locationLine}</p>
            {business.phone && (
              <p className="text-[11px] text-slate-600">Tel: {business.phone}</p>
            )}
            {business.gst_number && (
              <p className="text-[11px] font-semibold text-slate-700">
                GSTIN: {business.gst_number}
              </p>
            )}
          </div>

          <div className="space-y-0.5 border-b border-dashed border-slate-300 py-2.5 text-[11px]">
            <div className="flex justify-between">
              <span>Bill #:</span>
              <span className="font-bold">{sale.invoice_number}</span>
            </div>
            <div className="flex justify-between">
              <span>Date (IST):</span>
              <span>{formatDateTime(sale.sale_date)}</span>
            </div>
            <div className="flex justify-between">
              <span>Customer:</span>
              <span>{sale.customerName}</span>
            </div>
            {sale.vehicleNumber && (
              <div className="flex justify-between">
                <span>Vehicle:</span>
                <span className="font-semibold">{sale.vehicleNumber}</span>
              </div>
            )}
            {sale.customerGstin && (
              <div className="flex justify-between">
                <span>Cust GSTIN:</span>
                <span>{sale.customerGstin}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span>State:</span>
              <span>
                {sale.customerState} ({getIndianStateCode(sale.customerState)})
              </span>
            </div>
          </div>

          <div className="border-b border-dashed border-slate-300 py-2.5 space-y-2">
            <div className="flex justify-between font-bold text-[11px] border-b border-slate-200 pb-1">
              <span>PART / ITEM</span>
              <span>TOTAL</span>
            </div>
            {sale.items.map((item) => (
              <div key={item.id} className="space-y-0.5">
                <div className="flex justify-between gap-2">
                  <span className="font-semibold">{item.product_name}</span>
                  <span className="shrink-0">
                    {formatCurrency(item.line_total, currency)}
                  </span>
                </div>
                <p className="text-[10px] text-slate-500">
                  {item.hsn_code ? `HSN ${item.hsn_code} · ` : ""}
                  {item.quantity} × {formatCurrency(item.unit_price, currency)}
                  {item.discount_amount > 0
                    ? ` - Disc ${formatCurrency(item.discount_amount, currency)}`
                    : ""}
                  {` (GST ${item.tax_rate}%)`}
                </p>
              </div>
            ))}
          </div>

          <div className="space-y-1 border-b border-dashed border-slate-300 py-2.5 text-[11px]">
            <div className="flex justify-between">
              <span>Taxable Value</span>
              <span>{formatCurrency(taxableValue, currency)}</span>
            </div>
            {gstSplit.taxType === "intra" ? (
              <>
                <div className="flex justify-between">
                  <span>CGST</span>
                  <span>{formatCurrency(gstSplit.cgst, currency)}</span>
                </div>
                <div className="flex justify-between">
                  <span>SGST</span>
                  <span>{formatCurrency(gstSplit.sgst, currency)}</span>
                </div>
              </>
            ) : (
              <div className="flex justify-between">
                <span>IGST</span>
                <span>{formatCurrency(gstSplit.igst, currency)}</span>
              </div>
            )}
            {sale.discount_amount > 0 && (
              <div className="flex justify-between">
                <span>Bill Discount</span>
                <span>-{formatCurrency(sale.discount_amount, currency)}</span>
              </div>
            )}
            <div className="flex justify-between border-t border-slate-200 pt-1 text-sm font-bold">
              <span>TOTAL</span>
              <span>{formatCurrency(sale.total_amount, currency)}</span>
            </div>
            <p className="pt-1 text-[10px] text-slate-600 leading-snug">
              {amountInWords}
            </p>
            <div className="flex justify-between pt-1">
              <span>
                Paid ({sale.payment_method.replace("_", " ").toUpperCase()})
              </span>
              <span>{formatCurrency(sale.amount_paid, currency)}</span>
            </div>
            {sale.due_amount > 0 && (
              <div className="flex justify-between font-bold text-amber-700">
                <span>Balance Due</span>
                <span>{formatCurrency(sale.due_amount, currency)}</span>
              </div>
            )}
          </div>

          <p className="pt-3 text-center text-[11px] text-slate-600">
            {settings.invoiceFooter || `Thank you for shopping with ${businessName}!`}
          </p>
        </div>
      ) : (
        /* A4 Professional Tax Invoice Layout */
        <div className="print-only-container rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-900 shadow-xs sm:p-8">
          <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-6 sm:flex-row">
            <div className="space-y-2">
              {business.logo_url ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={business.logo_url}
                  alt={businessName}
                  className="h-10 max-w-44 object-contain"
                />
              ) : (
                <Logo href="" />
              )}
              <div className="space-y-0.5">
                <h2 className="text-lg font-bold text-slate-900">
                  {businessName}
                </h2>
                {business.address && (
                  <p className="text-xs text-slate-500">{business.address}</p>
                )}
                <p className="text-xs text-slate-500">{locationLine}</p>
                <p className="text-xs text-slate-600">
                  {[
                    business.phone ? `Tel: ${business.phone}` : "",
                    business.email,
                    business.gst_number ? `GSTIN: ${business.gst_number}` : "",
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </div>
            </div>

            <div className="space-y-1 sm:text-right">
              <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
                Tax Invoice
              </p>
              <div className="flex items-center gap-2 sm:justify-end">
                <span className="font-mono text-lg font-bold text-slate-900">
                  {sale.invoice_number}
                </span>
                {sale.is_cancelled ? (
                  <Badge variant="danger">Cancelled</Badge>
                ) : sale.payment_status === "paid" ? (
                  <Badge variant="success">Paid</Badge>
                ) : (
                  <Badge variant="warning">
                    {sale.payment_status.toUpperCase()}
                  </Badge>
                )}
              </div>
              <p className="text-xs text-slate-500">
                Date (IST): {formatDateTime(sale.sale_date)}
              </p>
              <p className="text-xs text-slate-600">
                Cashier: <strong>{sale.cashierName}</strong>
              </p>
            </div>
          </div>

          {/* Customer & Vehicle Block */}
          <div className="my-5 grid gap-4 rounded-xl border border-slate-200 bg-slate-50/60 p-4 sm:grid-cols-2">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Billed To
              </p>
              <p className="mt-1 font-semibold text-slate-900">
                {sale.customerName}
              </p>
              {sale.customerPhone && sale.customerPhone !== "—" && (
                <p className="text-xs text-slate-600">{sale.customerPhone}</p>
              )}
              {sale.customerGstin && (
                <p className="text-xs font-medium text-slate-700">
                  GSTIN: <span className="font-mono">{sale.customerGstin}</span>
                </p>
              )}
              {sale.customerAddress && (
                <p className="text-xs text-slate-500">{sale.customerAddress}</p>
              )}
            </div>
            <div className="sm:text-right text-xs text-slate-600 space-y-1">
              {sale.vehicleNumber && (
                <p>
                  Vehicle No.:{" "}
                  <strong className="font-mono text-slate-900">
                    {sale.vehicleNumber}
                  </strong>
                </p>
              )}
              <p>
                Place of Supply:{" "}
                <strong>
                  {sale.customerState} ({getIndianStateCode(sale.customerState)})
                </strong>
              </p>
              <p>
                Payment Method:{" "}
                <strong className="uppercase">
                  {sale.payment_method.replace("_", " ")}
                </strong>
              </p>
              <p>
                Status:{" "}
                <strong className="capitalize">
                  {sale.is_cancelled ? "Cancelled" : sale.payment_status}
                </strong>
              </p>
              {sale.notes && <p>Notes: {sale.notes}</p>}
            </div>
          </div>

          {/* Line Items */}
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Part / Product</TableHead>
                <TableHead>HSN</TableHead>
                <TableHead className="text-right">Qty</TableHead>
                <TableHead className="text-right">Rate</TableHead>
                <TableHead className="text-right">Discount</TableHead>
                <TableHead className="text-right">GST %</TableHead>
                <TableHead className="text-right">Total</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sale.items.map((item) => (
                <TableRow key={item.id}>
                  <TableCell className="font-medium text-slate-900">
                    {item.product_name}
                  </TableCell>
                  <TableCell className="font-mono text-xs text-slate-500">
                    {item.hsn_code || "—"}
                  </TableCell>
                  <TableCell className="text-right">{item.quantity}</TableCell>
                  <TableCell className="text-right">
                    {formatCurrency(item.unit_price, currency)}
                  </TableCell>
                  <TableCell className="text-right text-xs text-slate-500">
                    {item.discount_amount > 0
                      ? formatCurrency(item.discount_amount, currency)
                      : "—"}
                  </TableCell>
                  <TableCell className="text-right text-xs text-slate-500">
                    {item.tax_rate}%
                  </TableCell>
                  <TableCell className="text-right font-semibold text-slate-900">
                    {formatCurrency(item.line_total, currency)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>

          {/* Summary Footer */}
          <div className="mt-6 flex flex-col justify-between gap-4 border-t border-slate-200 pt-5 sm:flex-row">
            <div className="text-xs text-slate-500 space-y-2 max-w-md">
              <div className="rounded-lg bg-slate-50 p-2.5 border border-slate-200/80">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                  Amount Chargeable (in words)
                </p>
                <p className="mt-0.5 font-semibold text-slate-800">
                  {amountInWords}
                </p>
              </div>
              {sale.refundedTotal > 0 && (
                <p className="font-semibold text-rose-600">
                  Returned / Refunded Total:{" "}
                  {formatCurrency(sale.refundedTotal, currency)}
                </p>
              )}
              <p>
                {settings.invoiceFooter ||
                  `Thank you for your business with ${businessName}!`}
              </p>
              <p className="text-slate-400">
                Subject to {business.city || "Hubli"} Jurisdiction · Computer-generated tax invoice.
              </p>
            </div>

            <div className="w-full max-w-xs space-y-1.5 text-sm">
              <div className="flex justify-between text-slate-600">
                <span>Taxable Value</span>
                <span>{formatCurrency(taxableValue, currency)}</span>
              </div>
              {gstSplit.taxType === "intra" ? (
                <>
                  <div className="flex justify-between text-slate-600">
                    <span>CGST (50%)</span>
                    <span>{formatCurrency(gstSplit.cgst, currency)}</span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>SGST (50%)</span>
                    <span>{formatCurrency(gstSplit.sgst, currency)}</span>
                  </div>
                </>
              ) : (
                <div className="flex justify-between text-slate-600">
                  <span>IGST (Inter-state)</span>
                  <span>{formatCurrency(gstSplit.igst, currency)}</span>
                </div>
              )}
              {sale.discount_amount > 0 && (
                <div className="flex justify-between text-emerald-600">
                  <span>Bill Discount</span>
                  <span>-{formatCurrency(sale.discount_amount, currency)}</span>
                </div>
              )}
              <div className="flex justify-between border-t border-slate-200 pt-2 text-base font-bold text-slate-900">
                <span>Grand Total</span>
                <span className="text-indigo-600">
                  {formatCurrency(sale.total_amount, currency)}
                </span>
              </div>
              <div className="flex justify-between text-xs text-slate-600">
                <span>Amount Paid</span>
                <span>{formatCurrency(sale.amount_paid, currency)}</span>
              </div>
              {sale.due_amount > 0 && (
                <div className="flex justify-between text-xs font-semibold text-amber-600">
                  <span>Balance Due</span>
                  <span>{formatCurrency(sale.due_amount, currency)}</span>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
