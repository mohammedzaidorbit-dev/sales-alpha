"use client";

import { jsPDF } from "jspdf";
import { getIndianStateCode } from "@/lib/constants";
import type { BusinessRow } from "@/types/database";
import type { SaleWithDetails } from "@/lib/services/sales";
import { computeGstSplit, numberToIndianRupeesWords } from "@/lib/utils/gst";
import { formatDateTime } from "@/lib/utils";

function formatPdfMoney(amount: number, currency: string): string {
  const code = currency === "INR" ? "Rs." : currency;
  return `${code} ${amount.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function downloadInvoicePdf(
  sale: SaleWithDetails,
  business: BusinessRow,
  layout: "a4" | "thermal"
): void {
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
  const amountWords = numberToIndianRupeesWords(sale.total_amount);

  if (layout === "thermal") {
    const estimatedHeight = Math.max(185, 130 + sale.items.length * 15);
    const doc = new jsPDF({
      orientation: "portrait",
      unit: "mm",
      format: [80, estimatedHeight],
    });

    let y = 8;
    const centerX = 40;

    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.text(businessName, centerX, y, { align: "center" });
    y += 4.5;

    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    if (business.address) {
      const addrLines = doc.splitTextToSize(business.address, 70);
      doc.text(addrLines, centerX, y, { align: "center" });
      y += addrLines.length * 3.5;
    }
    doc.text(locationLine, centerX, y, { align: "center" });
    y += 3.5;
    if (business.phone) {
      doc.text(`Tel: ${business.phone}`, centerX, y, { align: "center" });
      y += 3.5;
    }
    if (business.gst_number) {
      doc.text(`GSTIN: ${business.gst_number}`, centerX, y, { align: "center" });
      y += 3.5;
    }

    y += 1.5;
    doc.line(5, y, 75, y);
    y += 4;

    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    doc.text(`Invoice: ${sale.invoice_number}`, 5, y);
    y += 4;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.text(`Date: ${formatDateTime(sale.sale_date)}`, 5, y);
    y += 3.5;
    doc.text(`Customer: ${sale.customerName}`, 5, y);
    y += 3.5;
    if (sale.vehicleNumber) {
      doc.text(`Vehicle: ${sale.vehicleNumber}`, 5, y);
      y += 3.5;
    }
    if (sale.customerGstin) {
      doc.text(`Cust GSTIN: ${sale.customerGstin}`, 5, y);
      y += 3.5;
    }

    doc.line(5, y, 75, y);
    y += 4;

    doc.setFont("helvetica", "bold");
    doc.text("Part / Item", 5, y);
    doc.text("Qty", 45, y, { align: "right" });
    doc.text("Total", 75, y, { align: "right" });
    y += 3;
    doc.line(5, y, 75, y);
    y += 4;

    doc.setFont("helvetica", "normal");
    for (const item of sale.items) {
      const nameLines = doc.splitTextToSize(item.product_name, 38);
      doc.text(nameLines, 5, y);
      doc.text(String(item.quantity), 45, y, { align: "right" });
      doc.text(formatPdfMoney(item.line_total, currency), 75, y, {
        align: "right",
      });
      y += Math.max(nameLines.length * 3.5, 4);
      doc.setFontSize(6.5);
      doc.text(
        `${item.hsn_code ? `HSN ${item.hsn_code} | ` : ""}${formatPdfMoney(item.unit_price, currency)} + GST ${item.tax_rate}%`,
        6,
        y
      );
      doc.setFontSize(7.5);
      y += 3.5;
    }

    doc.line(5, y, 75, y);
    y += 4;

    doc.text("Taxable Value:", 5, y);
    doc.text(formatPdfMoney(taxableValue, currency), 75, y, { align: "right" });
    y += 3.8;
    if (gstSplit.taxType === "intra") {
      doc.text("CGST:", 5, y);
      doc.text(formatPdfMoney(gstSplit.cgst, currency), 75, y, { align: "right" });
      y += 3.8;
      doc.text("SGST:", 5, y);
      doc.text(formatPdfMoney(gstSplit.sgst, currency), 75, y, { align: "right" });
      y += 3.8;
    } else {
      doc.text("IGST:", 5, y);
      doc.text(formatPdfMoney(gstSplit.igst, currency), 75, y, { align: "right" });
      y += 3.8;
    }

    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.text("GRAND TOTAL:", 5, y);
    doc.text(formatPdfMoney(sale.total_amount, currency), 75, y, {
      align: "right",
    });
    y += 4.2;

    doc.setFont("helvetica", "normal");
    doc.setFontSize(6.8);
    const wordLines = doc.splitTextToSize(amountWords, 70);
    doc.text(wordLines, 5, y);
    y += wordLines.length * 3.2 + 1;

    doc.setFontSize(7.5);
    doc.text(
      `Paid (${sale.payment_method.replace("_", " ").toUpperCase()}):`,
      5,
      y
    );
    doc.text(formatPdfMoney(sale.amount_paid, currency), 75, y, {
      align: "right",
    });
    y += 3.8;

    if (sale.due_amount > 0) {
      doc.setFont("helvetica", "bold");
      doc.text("Balance Due:", 5, y);
      doc.text(formatPdfMoney(sale.due_amount, currency), 75, y, {
        align: "right",
      });
      y += 4;
    }

    y += 3;
    doc.line(5, y, 75, y);
    y += 4.5;
    doc.setFont("helvetica", "bold");
    doc.text("Thank you for your business!", centerX, y, { align: "center" });

    doc.save(`${sale.invoice_number}-thermal.pdf`);
    return;
  }

  // A4 Layout
  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
  });

  let y = 18;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(17);
  doc.setTextColor(79, 70, 229);
  doc.text(businessName, 15, y);

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(14);
  doc.text("TAX INVOICE", 195, y, { align: "right" });
  y += 6;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  if (business.address) {
    doc.text(business.address, 15, y);
    y += 4.2;
  }
  doc.text(locationLine, 15, y);
  y += 4.2;
  doc.text(
    [
      business.phone ? `Phone: ${business.phone}` : "",
      business.email ? `Email: ${business.email}` : "",
      business.gst_number ? `GSTIN: ${business.gst_number}` : "",
    ]
      .filter(Boolean)
      .join("   |   "),
    15,
    y
  );

  doc.setFont("helvetica", "bold");
  doc.setTextColor(15, 23, 42);
  doc.text(`Invoice #: ${sale.invoice_number}`, 195, 24, { align: "right" });
  doc.setFont("helvetica", "normal");
  doc.text(`Date (IST): ${formatDateTime(sale.sale_date)}`, 195, 29, {
    align: "right",
  });
  doc.text(`Cashier: ${sale.cashierName}`, 195, 34, { align: "right" });

  y += 8;
  doc.setDrawColor(226, 232, 240);
  doc.line(15, y, 195, y);
  y += 7;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  doc.text("Bill To:", 15, y);
  if (sale.vehicleNumber) {
    doc.text(`Vehicle No: ${sale.vehicleNumber}`, 195, y, { align: "right" });
  }
  y += 4.5;
  doc.setFont("helvetica", "normal");
  doc.text(sale.customerName, 15, y);
  doc.text(
    `Place of Supply: ${sale.customerState} (${getIndianStateCode(sale.customerState)})`,
    195,
    y,
    { align: "right" }
  );
  y += 4.2;
  if (sale.customerPhone && sale.customerPhone !== "—") {
    doc.text(`Phone: ${sale.customerPhone}`, 15, y);
    y += 4.2;
  }
  if (sale.customerGstin) {
    doc.text(`GSTIN: ${sale.customerGstin}`, 15, y);
    y += 4.2;
  }
  if (sale.customerAddress) {
    doc.text(sale.customerAddress, 15, y);
    y += 4.2;
  }

  y += 5;
  doc.setFillColor(248, 250, 252);
  doc.rect(15, y - 4, 180, 8, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.text("Part / Product", 17, y + 1);
  doc.text("HSN", 90, y + 1);
  doc.text("Qty", 110, y + 1, { align: "right" });
  doc.text("Rate", 132, y + 1, { align: "right" });
  doc.text("Disc", 150, y + 1, { align: "right" });
  doc.text("GST", 166, y + 1, { align: "right" });
  doc.text("Total", 193, y + 1, { align: "right" });
  y += 8;

  doc.setFont("helvetica", "normal");
  for (const item of sale.items) {
    if (y > 250) {
      doc.addPage();
      y = 20;
    }
    const nameLines = doc.splitTextToSize(item.product_name, 70);
    doc.text(nameLines, 17, y);
    doc.text(item.hsn_code || "-", 90, y);
    doc.text(String(item.quantity), 110, y, { align: "right" });
    doc.text(formatPdfMoney(item.unit_price, currency), 132, y, {
      align: "right",
    });
    doc.text(formatPdfMoney(item.discount_amount, currency), 150, y, {
      align: "right",
    });
    doc.text(`${item.tax_rate}%`, 166, y, { align: "right" });
    doc.text(formatPdfMoney(item.line_total, currency), 193, y, {
      align: "right",
    });
    y += Math.max(nameLines.length * 4.5, 6.5);
  }

  y += 3;
  doc.line(15, y, 195, y);
  y += 7;

  doc.setFontSize(8.5);
  doc.setFont("helvetica", "bold");
  doc.text("Amount Chargeable (in words):", 15, y);
  doc.setFont("helvetica", "normal");
  const wrappedWords = doc.splitTextToSize(amountWords, 105);
  doc.text(wrappedWords, 15, y + 4.5);

  const summaryX = 135;
  doc.setFontSize(9);
  doc.text("Taxable Value:", summaryX, y);
  doc.text(formatPdfMoney(taxableValue, currency), 193, y, { align: "right" });
  y += 5;
  if (gstSplit.taxType === "intra") {
    doc.text("CGST (50%):", summaryX, y);
    doc.text(formatPdfMoney(gstSplit.cgst, currency), 193, y, {
      align: "right",
    });
    y += 5;
    doc.text("SGST (50%):", summaryX, y);
    doc.text(formatPdfMoney(gstSplit.sgst, currency), 193, y, {
      align: "right",
    });
    y += 5;
  } else {
    doc.text("IGST (Inter-state):", summaryX, y);
    doc.text(formatPdfMoney(gstSplit.igst, currency), 193, y, {
      align: "right",
    });
    y += 5;
  }

  if (sale.discount_amount > 0) {
    doc.text("Bill Discount:", summaryX, y);
    doc.text(`-${formatPdfMoney(sale.discount_amount, currency)}`, 193, y, {
      align: "right",
    });
    y += 5;
  }

  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text("Grand Total:", summaryX, y);
  doc.text(formatPdfMoney(sale.total_amount, currency), 193, y, {
    align: "right",
  });
  y += 6;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text(
    `Paid (${sale.payment_method.replace("_", " ").toUpperCase()}):`,
    summaryX,
    y
  );
  doc.text(formatPdfMoney(sale.amount_paid, currency), 193, y, {
    align: "right",
  });
  y += 5;
  if (sale.due_amount > 0) {
    doc.setFont("helvetica", "bold");
    doc.text("Balance Due:", summaryX, y);
    doc.text(formatPdfMoney(sale.due_amount, currency), 193, y, {
      align: "right",
    });
    y += 5;
  }

  y += 10;
  doc.setFont("helvetica", "italic");
  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139);
  doc.text(
    `Thank you for your business! Subject to ${business.city || "Hubli"} jurisdiction.`,
    105,
    y,
    { align: "center" }
  );

  doc.save(`${sale.invoice_number}.pdf`);
}
