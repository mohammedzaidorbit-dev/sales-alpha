"use client";
import { adminPath } from "@/lib/constants";

import * as React from "react";
import { Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import toast from "react-hot-toast";
import { z } from "zod";
import {
  AlertCircle,
  ArrowLeft,
  Plus,
  Save,
  Search,
  Trash2,
  UserPlus,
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
} from "@/components/ui";
import { PageHeader } from "@/components/shared/page-header";
import { useDemoStoreVersion } from "@/lib/demo-store";
import {
  createPurchase,
  generateNextPurchaseNumber,
} from "@/lib/services/purchases";
import {
  createSupplier,
  listSuppliers,
  type SupplierWithStats,
} from "@/lib/services/suppliers";
import {
  listProducts,
  type ProductWithRelations,
} from "@/lib/services/products";
import { formatCurrency } from "@/lib/utils";
import type { PaymentStatusDb } from "@/types/database";

interface DraftLine {
  product: ProductWithRelations;
  quantity: string;
  purchase_price: string;
  tax_rate: string;
}

const newPurchaseFormSchema = z.object({
  supplier_id: z.string().nullable(),
  invoice_number: z
    .string()
    .trim()
    .min(2, "Supplier invoice number is required."),
  purchase_date: z.string().min(1, "Purchase date is required."),
  discount_amount: z.coerce.number().min(0, "Discount cannot be negative."),
  payment_status: z.enum(["paid", "partial", "pending"]),
  amount_paid: z.coerce.number().min(0, "Amount paid cannot be negative."),
  notes: z.string().optional(),
  items: z
    .array(
      z.object({
        product_id: z.string().min(1),
        quantity: z.coerce
          .number()
          .gt(0, "Quantity must be greater than 0."),
        purchase_price: z.coerce
          .number()
          .min(0, "Purchase price cannot be negative."),
        tax_rate: z.coerce
          .number()
          .min(0, "Tax rate cannot be negative.")
          .max(100, "Tax rate cannot exceed 100%."),
      })
    )
    .min(1, "Add at least one product to this purchase order."),
});

const quickSupplierSchema = z.object({
  name: z.string().trim().min(2, "Supplier name is required."),
  phone: z.string().optional(),
  email: z
    .string()
    .trim()
    .email("Enter a valid email.")
    .or(z.literal(""))
    .optional(),
  gst_number: z.string().optional(),
  address: z.string().optional(),
});

function NewPurchaseWorkspaceInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const prefillProductId = searchParams.get("productId");
  const storeVersion = useDemoStoreVersion();

  const [suppliers, setSuppliers] = React.useState<SupplierWithStats[]>([]);
  const [products, setProducts] = React.useState<ProductWithRelations[]>([]);
  const [loading, setLoading] = React.useState(true);

  const [supplierId, setSupplierId] = React.useState("");
  const [invoiceNumber, setInvoiceNumber] = React.useState("");
  const [purchaseDate, setPurchaseDate] = React.useState("");
  const [discountAmount, setDiscountAmount] = React.useState("0");
  const [paymentStatus, setPaymentStatus] =
    React.useState<PaymentStatusDb>("paid");
  const [amountPaid, setAmountPaid] = React.useState("0");
  const [notes, setNotes] = React.useState("");
  const [lines, setLines] = React.useState<DraftLine[]>([]);
  const [productSearch, setProductSearch] = React.useState("");

  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [saving, setSaving] = React.useState(false);

  // Price difference confirmation modal
  const [priceDiffModalOpen, setPriceDiffModalOpen] = React.useState(false);
  const [changedPrices, setChangedPrices] = React.useState<
    Array<{ name: string; sku: string; oldPrice: number; newPrice: number }>
  >([]);
  const [pendingValidatedPayload, setPendingValidatedPayload] = React.useState<
    z.infer<typeof newPurchaseFormSchema> | null
  >(null);

  // Quick Add Supplier modal
  const [supplierModalOpen, setSupplierModalOpen] = React.useState(false);
  const [newSupplierName, setNewSupplierName] = React.useState("");
  const [newSupplierPhone, setNewSupplierPhone] = React.useState("");
  const [newSupplierEmail, setNewSupplierEmail] = React.useState("");
  const [newSupplierGst, setNewSupplierGst] = React.useState("");
  const [newSupplierAddress, setNewSupplierAddress] = React.useState("");
  const [supplierErrors, setSupplierErrors] = React.useState<
    Record<string, string>
  >({});
  const [savingSupplier, setSavingSupplier] = React.useState(false);

  const initializedRef = React.useRef(false);

  React.useEffect(() => {
    let active = true;
    Promise.all([listSuppliers(), listProducts()]).then(
      ([supRows, prodRows]) => {
        if (!active) return;
        setSuppliers(supRows);
        setProducts(prodRows);

        if (!initializedRef.current) {
          initializedRef.current = true;
          setInvoiceNumber(generateNextPurchaseNumber());
          setPurchaseDate(new Date().toISOString().slice(0, 10));

          if (prefillProductId) {
            const match = prodRows.find((p) => p.id === prefillProductId);
            if (match) {
              const suggestedQty = Math.max(
                1,
                match.reorder_level * 2 - match.current_stock
              );
              setLines([
                {
                  product: match,
                  quantity: String(suggestedQty),
                  purchase_price: String(match.purchase_price),
                  tax_rate: String(match.tax_rate),
                },
              ]);
              if (match.supplier_id) {
                setSupplierId(match.supplier_id);
              } else if (supRows[0]?.id) {
                setSupplierId(supRows[0].id);
              }
            }
          } else if (supRows[0]?.id) {
            setSupplierId(supRows[0].id);
          }
        }
        setLoading(false);
      }
    );
    return () => {
      active = false;
    };
  }, [storeVersion, prefillProductId]);

  const matchingProducts = React.useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    return products
      .filter((p) => {
        if (!q) return true;
        return (
          p.name.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q) ||
          (p.barcode ?? "").toLowerCase().includes(q)
        );
      })
      .slice(0, 8);
  }, [products, productSearch]);

  const addProductRow = (product: ProductWithRelations) => {
    setErrors((prev) => ({ ...prev, items: "" }));
    const alreadyInList = lines.some(
      (line) => line.product.id === product.id
    );

    if (alreadyInList) {
      setLines((prev) =>
        prev.map((line) =>
          line.product.id === product.id
            ? {
                ...line,
                quantity: String((Number(line.quantity) || 0) + 1),
              }
            : line
        )
      );
      toast.success(`Increased quantity for ${product.name}`);
      return;
    }

    const defaultQty =
      product.current_stock <= product.reorder_level
        ? Math.max(1, product.reorder_level * 2 - product.current_stock)
        : 1;

    setLines((prev) => [
      ...prev,
      {
        product,
        quantity: String(defaultQty),
        purchase_price: String(product.purchase_price),
        tax_rate: String(product.tax_rate),
      },
    ]);
    setProductSearch("");
  };

  const updateRow = (productId: string, patch: Partial<DraftLine>) => {
    setLines((prev) =>
      prev.map((line) =>
        line.product.id === productId ? { ...line, ...patch } : line
      )
    );
  };

  const removeRow = (productId: string) => {
    setLines((prev) => prev.filter((line) => line.product.id !== productId));
  };

  const summary = React.useMemo(() => {
    let subtotal = 0;
    let tax = 0;
    for (const line of lines) {
      const qty = Math.max(Number(line.quantity) || 0, 0);
      const cost = Math.max(Number(line.purchase_price) || 0, 0);
      const taxRate = Math.max(Number(line.tax_rate) || 0, 0);
      const lineSub = qty * cost;
      subtotal += lineSub;
      tax += lineSub * (taxRate / 100);
    }
    const discount = Math.max(Number(discountAmount) || 0, 0);
    const grandTotal = Number(Math.max(subtotal + tax - discount, 0).toFixed(2));
    const paid =
      paymentStatus === "paid"
        ? grandTotal
        : paymentStatus === "pending"
          ? 0
          : Math.min(Math.max(Number(amountPaid) || 0, 0), grandTotal);
    const due = Number(Math.max(grandTotal - paid, 0).toFixed(2));

    return {
      subtotal: Number(subtotal.toFixed(2)),
      tax: Number(tax.toFixed(2)),
      discount: Number(discount.toFixed(2)),
      grandTotal,
      paid,
      due,
    };
  }, [lines, discountAmount, paymentStatus, amountPaid]);

  const executeSavePurchase = async (
    payload: z.infer<typeof newPurchaseFormSchema>,
    updateProductPrices: boolean
  ) => {
    setSaving(true);
    try {
      const created = await createPurchase({
        supplier_id: payload.supplier_id,
        invoice_number: payload.invoice_number,
        purchase_date: payload.purchase_date,
        discount_amount: payload.discount_amount,
        payment_status: payload.payment_status,
        amount_paid:
          payload.payment_status === "paid"
            ? summary.grandTotal
            : payload.payment_status === "pending"
              ? 0
              : payload.amount_paid,
        notes: payload.notes,
        update_product_prices: updateProductPrices,
        items: payload.items,
      });

      toast.success(
        `Purchase ${created.invoice_number} saved and stock increased!`
      );
      setPriceDiffModalOpen(false);
      router.push(adminPath(`/purchases/${created.id}`));
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Unable to save purchase.";
      setErrors({ form: msg });
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setErrors({});

    const parsed = newPurchaseFormSchema.safeParse({
      supplier_id: supplierId || null,
      invoice_number: invoiceNumber,
      purchase_date: purchaseDate,
      discount_amount: discountAmount,
      payment_status: paymentStatus,
      amount_paid:
        paymentStatus === "paid"
          ? summary.grandTotal
          : paymentStatus === "pending"
            ? 0
            : amountPaid,
      notes,
      items: lines.map((line) => ({
        product_id: line.product.id,
        quantity: line.quantity,
        purchase_price: line.purchase_price,
        tax_rate: line.tax_rate,
      })),
    });

    if (!parsed.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? "form");
        if (!nextErrors[key]) nextErrors[key] = issue.message;
      }
      setErrors(nextErrors);
      toast.error(
        parsed.error.issues[0]?.message ?? "Please fix the form errors."
      );
      return;
    }

    if (
      parsed.data.payment_status === "partial" &&
      parsed.data.amount_paid > summary.grandTotal
    ) {
      setErrors({
        amount_paid: "Amount paid cannot exceed the grand total.",
      });
      return;
    }

    // Check if any product purchase price differs from the saved catalog price.
    const diffs: Array<{
      name: string;
      sku: string;
      oldPrice: number;
      newPrice: number;
    }> = [];
    for (const item of parsed.data.items) {
      const prod = products.find((p) => p.id === item.product_id);
      if (prod && Number(item.purchase_price) !== Number(prod.purchase_price)) {
        diffs.push({
          name: prod.name,
          sku: prod.sku,
          oldPrice: prod.purchase_price,
          newPrice: item.purchase_price,
        });
      }
    }

    if (diffs.length > 0) {
      setChangedPrices(diffs);
      setPendingValidatedPayload(parsed.data);
      setPriceDiffModalOpen(true);
      return;
    }

    await executeSavePurchase(parsed.data, false);
  };

  const handleSaveQuickSupplier = async (event: React.FormEvent) => {
    event.preventDefault();
    setSupplierErrors({});
    const parsed = quickSupplierSchema.safeParse({
      name: newSupplierName,
      phone: newSupplierPhone,
      email: newSupplierEmail,
      gst_number: newSupplierGst,
      address: newSupplierAddress,
    });

    if (!parsed.success) {
      const next: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const k = String(issue.path[0] ?? "name");
        if (!next[k]) next[k] = issue.message;
      }
      setSupplierErrors(next);
      return;
    }

    setSavingSupplier(true);
    try {
      const created = await createSupplier(parsed.data);
      setSupplierId(created.id);
      setSupplierModalOpen(false);
      setNewSupplierName("");
      setNewSupplierPhone("");
      setNewSupplierEmail("");
      setNewSupplierGst("");
      setNewSupplierAddress("");
      toast.success(`Supplier "${created.name}" added and selected`);
    } finally {
      setSavingSupplier(false);
    }
  };

  if (loading) {
    return <LoadingSkeleton className="h-96 w-full rounded-2xl" />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="New Purchase Order"
        description="Record incoming supplier stock, calculate taxes & dues, and update inventory automatically."
        badge={<Badge variant="primary">Stock-In</Badge>}
        actions={
          <Link
            href={adminPath("/purchases")}
            className="inline-flex h-9.5 items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Purchases
          </Link>
        }
      />

      <form onSubmit={handleSubmit} className="space-y-6" noValidate>
        {errors.form && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm font-medium text-rose-700"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{errors.form}</span>
          </div>
        )}

        {/* Header Fields */}
        <Card>
          <CardHeader>
            <CardTitle>Purchase Details</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="purchase-supplier"
                  className="block text-sm font-medium text-slate-700 dark:text-slate-200"
                >
                  Supplier
                </label>
                <button
                  type="button"
                  onClick={() => setSupplierModalOpen(true)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-700 cursor-pointer"
                >
                  <UserPlus className="h-3 w-3" />
                  Add New Supplier
                </button>
              </div>
              <Select
                id="purchase-supplier"
                value={supplierId}
                onChange={(e) => setSupplierId(e.target.value)}
                options={[
                  { label: "Direct / Walk-in Supplier", value: "" },
                  ...suppliers.map((s) => ({ label: s.name, value: s.id })),
                ]}
              />
            </div>

            <Input
              label="Supplier Invoice Number"
              value={invoiceNumber}
              onChange={(e) => setInvoiceNumber(e.target.value)}
              error={errors.invoice_number}
              placeholder="e.g. PO-2026-0104"
              required
            />

            <Input
              label="Purchase Date"
              type="date"
              value={purchaseDate}
              onChange={(e) => setPurchaseDate(e.target.value)}
              error={errors.purchase_date}
              required
            />
          </CardContent>
        </Card>

        {/* Product Search & Line Items */}
        <div className="grid gap-6 lg:grid-cols-12">
          <Card className="lg:col-span-8">
            <CardHeader>
              <CardTitle>Purchase Items</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Input
                  value={productSearch}
                  onChange={(e) => setProductSearch(e.target.value)}
                  placeholder="Search product by name, SKU, or barcode to add..."
                  leftIcon={<Search className="h-4 w-4" />}
                  aria-label="Search products to add to purchase"
                />

                <div className="flex flex-wrap gap-2">
                  {matchingProducts.map((prod) => (
                    <button
                      key={prod.id}
                      type="button"
                      onClick={() => addProductRow(prod)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50/80 px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-200 cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5 text-indigo-600" />
                      <span>{prod.name}</span>
                      <span className="font-mono text-[11px] text-slate-400">
                        ({prod.sku})
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {errors.items && (
                <p className="text-xs font-medium text-rose-600">
                  {errors.items}
                </p>
              )}

              {lines.length === 0 ? (
                <EmptyState
                  title="No items added yet"
                  description="Search or click any product chip above to add it to this purchase order."
                />
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Product</TableHead>
                      <TableHead className="w-24">Qty</TableHead>
                      <TableHead className="w-32">Unit Cost</TableHead>
                      <TableHead className="w-24">Tax %</TableHead>
                      <TableHead className="text-right">Line Total</TableHead>
                      <TableHead className="w-12 text-right">Remove</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {lines.map((line) => {
                      const q = Math.max(Number(line.quantity) || 0, 0);
                      const c = Math.max(Number(line.purchase_price) || 0, 0);
                      const t = Math.max(Number(line.tax_rate) || 0, 0);
                      const lineTotal = q * c * (1 + t / 100);

                      return (
                        <TableRow key={line.product.id}>
                          <TableCell>
                            <div>
                              <p className="font-semibold text-slate-900 dark:text-white">
                                {line.product.name}
                              </p>
                              <p className="font-mono text-xs text-slate-400">
                                {line.product.sku} · Stock:{" "}
                                {line.product.current_stock} {line.product.unit}
                              </p>
                            </div>
                          </TableCell>
                          <TableCell>
                            <Input
                              type="number"
                              min="1"
                              step="1"
                              value={line.quantity}
                              onChange={(e) =>
                                updateRow(line.product.id, {
                                  quantity: e.target.value,
                                })
                              }
                              aria-label={`Quantity for ${line.product.name}`}
                            />
                          </TableCell>
                          <TableCell>
                            <Input
                              type="number"
                              min="0"
                              step="0.01"
                              value={line.purchase_price}
                              onChange={(e) =>
                                updateRow(line.product.id, {
                                  purchase_price: e.target.value,
                                })
                              }
                              aria-label={`Purchase price for ${line.product.name}`}
                            />
                          </TableCell>
                          <TableCell>
                            <Input
                              type="number"
                              min="0"
                              max="100"
                              step="0.01"
                              value={line.tax_rate}
                              onChange={(e) =>
                                updateRow(line.product.id, {
                                  tax_rate: e.target.value,
                                })
                              }
                              aria-label={`Tax rate for ${line.product.name}`}
                            />
                          </TableCell>
                          <TableCell className="text-right font-semibold whitespace-nowrap">
                            {formatCurrency(lineTotal)}
                          </TableCell>
                          <TableCell className="text-right">
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              onClick={() => removeRow(line.product.id)}
                              aria-label={`Remove ${line.product.name}`}
                              className="text-rose-600 hover:bg-rose-50"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>

          {/* Bill Summary & Payment */}
          <Card className="lg:col-span-4 h-fit">
            <CardHeader>
              <CardTitle>Bill Summary &amp; Payment</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <Input
                label="Discount"
                type="number"
                min="0"
                step="0.01"
                value={discountAmount}
                onChange={(e) => setDiscountAmount(e.target.value)}
                error={errors.discount_amount}
              />

              <Select
                label="Payment Status"
                value={paymentStatus}
                onChange={(e) => {
                  const nextStatus = e.target.value as PaymentStatusDb;
                  setPaymentStatus(nextStatus);
                  if (nextStatus === "paid") {
                    setAmountPaid(String(summary.grandTotal));
                  } else if (nextStatus === "pending") {
                    setAmountPaid("0");
                  }
                }}
                options={[
                  { label: "Paid", value: "paid" },
                  { label: "Partial", value: "partial" },
                  { label: "Pending", value: "pending" },
                ]}
              />

              {paymentStatus === "partial" && (
                <Input
                  label="Amount Paid"
                  type="number"
                  min="0"
                  step="0.01"
                  value={amountPaid}
                  onChange={(e) => setAmountPaid(e.target.value)}
                  error={errors.amount_paid}
                />
              )}

              <Input
                label="Notes (Optional)"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Challan #, payment terms..."
              />

              <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/80 p-4 text-sm dark:border-slate-800 dark:bg-slate-800/50">
                <div className="flex justify-between text-slate-600 dark:text-slate-300">
                  <span>Subtotal</span>
                  <span>{formatCurrency(summary.subtotal)}</span>
                </div>
                <div className="flex justify-between text-slate-600 dark:text-slate-300">
                  <span>Tax</span>
                  <span>{formatCurrency(summary.tax)}</span>
                </div>
                {summary.discount > 0 && (
                  <div className="flex justify-between text-emerald-600">
                    <span>Discount</span>
                    <span>-{formatCurrency(summary.discount)}</span>
                  </div>
                )}
                <div className="flex justify-between border-t border-slate-200 pt-2 text-base font-bold text-slate-900 dark:border-slate-700 dark:text-white">
                  <span>Grand Total</span>
                  <span className="text-indigo-600">
                    {formatCurrency(summary.grandTotal)}
                  </span>
                </div>
                <div className="flex justify-between text-xs text-slate-500">
                  <span>Amount Paid</span>
                  <span>{formatCurrency(summary.paid)}</span>
                </div>
                <div className="flex justify-between text-xs font-semibold text-amber-600">
                  <span>Due Amount</span>
                  <span>{formatCurrency(summary.due)}</span>
                </div>
              </div>

              <Button
                type="submit"
                size="lg"
                className="w-full"
                isLoading={saving}
                leftIcon={<Save className="h-4 w-4" />}
              >
                Save Purchase &amp; Receive Stock
              </Button>
            </CardContent>
          </Card>
        </div>
      </form>

      {/* Quick Add Supplier Modal */}
      <ModalDialog
        open={supplierModalOpen}
        onClose={() => setSupplierModalOpen(false)}
        title="Add New Supplier"
        description="Quickly add a supplier and select it for this purchase."
        footer={
          <>
            <Button
              variant="outline"
              onClick={() => setSupplierModalOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              form="quick-supplier-form"
              isLoading={savingSupplier}
            >
              Add Supplier
            </Button>
          </>
        }
      >
        <form
          id="quick-supplier-form"
          onSubmit={handleSaveQuickSupplier}
          className="space-y-4"
        >
          <Input
            label="Supplier Name"
            value={newSupplierName}
            onChange={(e) => setNewSupplierName(e.target.value)}
            error={supplierErrors.name}
            required
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Phone"
              value={newSupplierPhone}
              onChange={(e) => setNewSupplierPhone(e.target.value)}
            />
            <Input
              label="Email"
              type="email"
              value={newSupplierEmail}
              onChange={(e) => setNewSupplierEmail(e.target.value)}
              error={supplierErrors.email}
            />
          </div>
          <Input
            label="GST Number"
            value={newSupplierGst}
            onChange={(e) => setNewSupplierGst(e.target.value)}
          />
          <Input
            label="Address"
            value={newSupplierAddress}
            onChange={(e) => setNewSupplierAddress(e.target.value)}
          />
        </form>
      </ModalDialog>

      {/* Purchase Price Difference Confirmation Modal */}
      <ModalDialog
        open={priceDiffModalOpen}
        onClose={() => setPriceDiffModalOpen(false)}
        title="Update Product Purchase Prices?"
        description="One or more items have a different purchase cost than saved in your catalog."
        size="md"
        footer={
          <>
            <Button
              variant="outline"
              isLoading={saving}
              onClick={() => {
                if (pendingValidatedPayload) {
                  void executeSavePurchase(pendingValidatedPayload, false);
                }
              }}
            >
              Keep Saved Prices &amp; Save
            </Button>
            <Button
              isLoading={saving}
              onClick={() => {
                if (pendingValidatedPayload) {
                  void executeSavePurchase(pendingValidatedPayload, true);
                }
              }}
            >
              Update Catalog Prices &amp; Save
            </Button>
          </>
        }
      >
        <div className="space-y-2.5 text-sm">
          {changedPrices.map((diff) => (
            <div
              key={diff.sku}
              className="flex items-center justify-between rounded-xl border border-slate-200 p-3 dark:border-slate-800"
            >
              <div>
                <p className="font-semibold text-slate-900 dark:text-white">
                  {diff.name}
                </p>
                <p className="font-mono text-xs text-slate-400">{diff.sku}</p>
              </div>
              <div className="text-right text-xs">
                <p className="text-slate-400 line-through">
                  Saved: {formatCurrency(diff.oldPrice)}
                </p>
                <p className="font-bold text-indigo-600">
                  New: {formatCurrency(diff.newPrice)}
                </p>
              </div>
            </div>
          ))}
        </div>
      </ModalDialog>
    </div>
  );
}

export function NewPurchaseWorkspace() {
  return (
    <Suspense fallback={<LoadingSkeleton className="h-96 w-full rounded-2xl" />}>
      <NewPurchaseWorkspaceInner />
    </Suspense>
  );
}
