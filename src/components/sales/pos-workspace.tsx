"use client";

import * as React from "react";
import Link from "next/link";
import toast from "react-hot-toast";
import { z } from "zod";
import {
  CheckCircle2,
  Clock,
  Minus,
  PauseCircle,
  Play,
  Plus,
  Receipt,
  Search,
  ShoppingCart,
  Trash2,
  UserPlus,
  X,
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
} from "@/components/ui";
import { PageHeader } from "@/components/shared/page-header";
import { LowStockBadge } from "@/components/products/low-stock-badge";
import { ProductThumbnail } from "@/components/products/product-thumbnail";
import { adminPath,  INDIAN_STATES   } from "@/lib/constants";
import { computeGstSplit } from "@/lib/utils/gst";
import { customerSchema as quickCustomerSchema } from "@/lib/validations/entities";
import { InvoiceDocument } from "@/components/sales/invoice-document";
import { useHasMounted } from "@/hooks/use-has-mounted";
import { demoStore, useDemoStoreVersion } from "@/lib/demo-store";
import { listCategories } from "@/lib/services/categories";
import {
  createCustomer,
  listCustomers,
  type CustomerWithStats,
} from "@/lib/services/customers";
import {
  listProducts,
  type ProductWithRelations,
} from "@/lib/services/products";
import {
  createSale,
  deleteHeldBill,
  generateNextInvoiceNumber,
  holdBill,
  listHeldBills,
  type SaleWithDetails,
} from "@/lib/services/sales";
import { cn, formatCurrency, formatShortDate } from "@/lib/utils";
import type { HeldBill } from "@/lib/demo-data";
import type {
  CategoryRow,
  PaymentMethodDb,
  PaymentStatusDb,
} from "@/types/database";

interface CartItem {
  product: ProductWithRelations;
  quantity: number;
  discountType: "fixed" | "percent";
  discountValue: number;
}

const posCheckoutSchema = z.object({
  customer_id: z.string().nullable(),
  payment_method: z.enum(["cash", "upi", "card", "bank_transfer", "credit"]),
  payment_status: z.enum(["paid", "partial", "pending"]),
  amount_paid: z.coerce.number().min(0, "Amount paid cannot be negative."),
  items: z.array(z.unknown()).min(1, "Add at least one item to the cart."),
});

export function PosWorkspace() {
  const storeVersion = useDemoStoreVersion();
  const searchInputRef = React.useRef<HTMLInputElement>(null);

  const [products, setProducts] = React.useState<ProductWithRelations[]>([]);
  const [categories, setCategories] = React.useState<CategoryRow[]>([]);
  const [customers, setCustomers] = React.useState<CustomerWithStats[]>([]);
  const [heldBills, setHeldBills] = React.useState<HeldBill[]>([]);
  const [loading, setLoading] = React.useState(true);

  const [search, setSearch] = React.useState("");
  const [selectedCategory, setSelectedCategory] = React.useState("all");
  const [cart, setCart] = React.useState<CartItem[]>([]);
  const [mobileCartOpen, setMobileCartOpen] = React.useState(false);

  // Bill summary state
  const [customerId, setCustomerId] = React.useState<string>("");
  const [customerState, setCustomerState] = React.useState<string>("Karnataka");
  const [vehicleNumber, setVehicleNumber] = React.useState<string>("");
  const [billDiscountType, setBillDiscountType] = React.useState<
    "fixed" | "percent"
  >("fixed");
  const [billDiscountValue, setBillDiscountValue] = React.useState("0");
  const [roundOff, setRoundOff] = React.useState(false);
  const [paymentMethod, setPaymentMethod] =
    React.useState<PaymentMethodDb>("cash");
  const [paymentStatus, setPaymentStatus] =
    React.useState<PaymentStatusDb>("paid");
  const [amountPaid, setAmountPaid] = React.useState("");
  const [cashReceived, setCashReceived] = React.useState("");
  const [notes, setNotes] = React.useState("");
  const [checkoutError, setCheckoutError] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  // Modals
  const [heldModalOpen, setHeldModalOpen] = React.useState(false);
  const [customerModalOpen, setCustomerModalOpen] = React.useState(false);
  const [newCustomerName, setNewCustomerName] = React.useState("");
  const [newCustomerPhone, setNewCustomerPhone] = React.useState("");
  const [newCustomerEmail, setNewCustomerEmail] = React.useState("");
  const [newCustomerAddress, setNewCustomerAddress] = React.useState("");
  const [newCustomerState, setNewCustomerState] = React.useState("Karnataka");
  const [newCustomerGstin, setNewCustomerGstin] = React.useState("");
  const [newCustomerVehicle, setNewCustomerVehicle] = React.useState("");
  const [customerErrors, setCustomerErrors] = React.useState<
    Record<string, string>
  >({});
  const [savingCustomer, setSavingCustomer] = React.useState(false);

  const [completedSale, setCompletedSale] =
    React.useState<SaleWithDetails | null>(null);

  const mounted = useHasMounted();
  const mountedState = mounted ? demoStore.getState() : null;
  const currency = mountedState?.business.currency || "INR";
  const businessState = mountedState?.business.state || "Karnataka";

  React.useEffect(() => {
    if (!mounted) return;
    let active = true;
    Promise.all([
      listProducts(),
      listCategories(),
      listCustomers(),
      listHeldBills(),
    ]).then(([prodRows, catRows, custRows, heldRows]) => {
      if (!active) return;
      setProducts(prodRows);
      setCategories(catRows);
      setCustomers(custRows);
      setHeldBills(heldRows);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [mounted, storeVersion]);

  const filteredProducts = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (!p.is_active) return false;
      const matchesCat =
        selectedCategory === "all" || p.category_id === selectedCategory;
      const matchesQuery =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        (p.barcode ?? "").toLowerCase().includes(q) ||
        (p.brand ?? "").toLowerCase().includes(q) ||
        (p.part_number ?? "").toLowerCase().includes(q) ||
        (p.compatible_model ?? "").toLowerCase().includes(q);
      return matchesCat && matchesQuery;
    });
  }, [products, search, selectedCategory]);

  const addToCart = React.useCallback((product: ProductWithRelations) => {
    setCheckoutError(null);
    if (!product.is_active) {
      toast.error(`${product.name} is inactive.`);
      return;
    }
    if (product.current_stock <= 0) {
      toast.error(`${product.name} is out of stock.`);
      return;
    }

    setCart((prev) => {
      const existing = prev.find((item) => item.product.id === product.id);
      if (existing) {
        if (existing.quantity >= product.current_stock) {
          toast.error(
            `Cannot exceed available stock (${product.current_stock} ${product.unit}) for ${product.name}.`
          );
          return prev;
        }
        return prev.map((item) =>
          item.product.id === product.id
            ? { ...item, quantity: item.quantity + 1 }
            : item
        );
      }
      return [
        ...prev,
        { product, quantity: 1, discountType: "fixed", discountValue: 0 },
      ];
    });
  }, []);

  const updateCartQty = (productId: string, nextQty: number) => {
    setCheckoutError(null);
    if (Number.isNaN(nextQty) || nextQty <= 0) {
      setCart((prev) => prev.filter((item) => item.product.id !== productId));
      return;
    }

    setCart((prev) =>
      prev.map((item) => {
        if (item.product.id !== productId) return item;
        if (nextQty > item.product.current_stock) {
          toast.error(
            `Only ${item.product.current_stock} ${item.product.unit} available for ${item.product.name}.`
          );
          return { ...item, quantity: item.product.current_stock };
        }
        return { ...item, quantity: nextQty };
      })
    );
  };

  const updateItemDiscount = (
    productId: string,
    patch: Partial<Pick<CartItem, "discountType" | "discountValue">>
  ) => {
    setCart((prev) =>
      prev.map((item) =>
        item.product.id === productId ? { ...item, ...patch } : item
      )
    );
  };

  const computeLineBreakdown = (item: CartItem) => {
    const gross = item.product.selling_price * item.quantity;
    const rawDiscount =
      item.discountType === "percent"
        ? gross * (Math.min(Math.max(item.discountValue, 0), 100) / 100)
        : Math.max(item.discountValue, 0);
    const discountAmount = Math.min(rawDiscount, gross);
    const netSub = Math.max(gross - discountAmount, 0);
    const tax = netSub * (item.product.tax_rate / 100);
    const total = netSub + tax;
    return {
      gross,
      discountAmount: Number(discountAmount.toFixed(2)),
      netSub: Number(netSub.toFixed(2)),
      tax: Number(tax.toFixed(2)),
      total: Number(total.toFixed(2)),
    };
  };

  const totals = React.useMemo(() => {
    let grossSubtotal = 0;
    let itemDiscounts = 0;
    let netSubtotal = 0;
    let tax = 0;

    for (const item of cart) {
      const b = computeLineBreakdown(item);
      grossSubtotal += b.gross;
      itemDiscounts += b.discountAmount;
      netSubtotal += b.netSub;
      tax += b.tax;
    }

    const billDiscInput = Math.max(Number(billDiscountValue) || 0, 0);
    const billDiscount =
      billDiscountType === "percent"
        ? (netSubtotal + tax) * (Math.min(billDiscInput, 100) / 100)
        : Math.min(billDiscInput, netSubtotal + tax);

    const rawGrand = Math.max(netSubtotal + tax - billDiscount, 0);
    const grandTotal = roundOff
      ? Math.round(rawGrand)
      : Number(rawGrand.toFixed(2));
    const roundOffDelta = Number((grandTotal - rawGrand).toFixed(2));

    const paid =
      paymentStatus === "paid"
        ? grandTotal
        : paymentStatus === "pending"
          ? 0
          : Math.min(Math.max(Number(amountPaid) || 0, 0), grandTotal);
    const due = Number(Math.max(grandTotal - paid, 0).toFixed(2));

    const receivedNum = Number(cashReceived) || 0;
    const changeToReturn =
      paymentMethod === "cash" &&
      paymentStatus === "paid" &&
      receivedNum > grandTotal
        ? Number((receivedNum - grandTotal).toFixed(2))
        : 0;

    return {
      grossSubtotal: Number(grossSubtotal.toFixed(2)),
      itemDiscounts: Number(itemDiscounts.toFixed(2)),
      netSubtotal: Number(netSubtotal.toFixed(2)),
      tax: Number(tax.toFixed(2)),
      billDiscount: Number(billDiscount.toFixed(2)),
      roundOffDelta,
      grandTotal,
      paid,
      due,
      changeToReturn,
    };
  }, [
    cart,
    billDiscountType,
    billDiscountValue,
    roundOff,
    paymentStatus,
    amountPaid,
    paymentMethod,
    cashReceived,
  ]);

  const resetCartState = React.useCallback(() => {
    setCart([]);
    setCustomerId("");
    setCustomerState(demoStore.getState().business.state || "Karnataka");
    setVehicleNumber("");
    setBillDiscountValue("0");
    setBillDiscountType("fixed");
    setRoundOff(false);
    setPaymentMethod("cash");
    setPaymentStatus("paid");
    setAmountPaid("");
    setCashReceived("");
    setNotes("");
    setCheckoutError(null);
    setMobileCartOpen(false);
  }, []);

  const handleCheckout = React.useCallback(
    async (event?: React.FormEvent) => {
      event?.preventDefault();
      setCheckoutError(null);

      const parsed = posCheckoutSchema.safeParse({
        customer_id: customerId || null,
        payment_method: paymentMethod,
        payment_status: paymentStatus,
        amount_paid:
          paymentStatus === "paid"
            ? totals.grandTotal
            : paymentStatus === "pending"
              ? 0
              : amountPaid || 0,
        items: cart,
      });

      if (!parsed.success) {
        const msg = parsed.error.issues[0]?.message ?? "Invalid bill details.";
        setCheckoutError(msg);
        toast.error(msg);
        return;
      }

      if (totals.due > 0 && !customerId) {
        const msg =
          "Please select a customer (or add one) when a bill has a due amount.";
        setCheckoutError(msg);
        toast.error(msg);
        return;
      }

      setSubmitting(true);
      try {
        const created = await createSale({
          customer_id: customerId || null,
          customer_state: customerState,
          vehicle_number: vehicleNumber.trim().toUpperCase() || null,
          invoice_number: generateNextInvoiceNumber(),
          discount_amount: totals.billDiscount,
          round_off: roundOff,
          payment_method: paymentMethod,
          payment_status: paymentStatus,
          amount_paid: totals.paid,
          notes: notes || null,
          items: cart.map((item) => {
            const b = computeLineBreakdown(item);
            return {
              product_id: item.product.id,
              quantity: item.quantity,
              unit_price: item.product.selling_price,
              discount_amount: b.discountAmount,
              tax_rate: item.product.tax_rate,
            };
          }),
        });

        toast.success(`Invoice ${created.invoice_number} completed!`);
        resetCartState();
        setCompletedSale(created);
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : "Unable to complete sale.";
        setCheckoutError(msg);
        toast.error(msg);
      } finally {
        setSubmitting(false);
      }
    },
    [
      customerId,
      customerState,
      vehicleNumber,
      paymentMethod,
      paymentStatus,
      totals,
      amountPaid,
      cart,
      roundOff,
      notes,
      resetCartState,
    ]
  );

  // Keyboard shortcuts: F2 focus search, F9 complete sale, Esc clear search
  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "F2") {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (e.key === "F9") {
        if (
          cart.length > 0 &&
          !completedSale &&
          !customerModalOpen &&
          !heldModalOpen &&
          !submitting
        ) {
          e.preventDefault();
          void handleCheckout();
        }
      } else if (
        e.key === "Escape" &&
        document.activeElement === searchInputRef.current
      ) {
        setSearch("");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    cart.length,
    completedSale,
    customerModalOpen,
    heldModalOpen,
    submitting,
    handleCheckout,
  ]);

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== "Enter") return;
    e.preventDefault();
    const q = search.trim().toLowerCase();
    if (!q) return;

    const exactMatch = products.find(
      (p) =>
        p.is_active &&
        ((p.barcode ?? "").toLowerCase() === q ||
          p.sku.toLowerCase() === q ||
          (p.part_number ?? "").toLowerCase() === q ||
          p.name.toLowerCase() === q)
    );

    const target =
      exactMatch ??
      (filteredProducts.length === 1 ? filteredProducts[0] : null);

    if (target) {
      addToCart(target);
      toast.success(`Added ${target.name}`);
      setSearch("");
    } else {
      toast.error("No unique barcode/SKU match found.");
    }
  };

  const handleHoldBill = async () => {
    if (cart.length === 0) {
      toast.error("Cart is empty.");
      return;
    }

    const customerName =
      customers.find((c) => c.id === customerId)?.name ?? "Walk-in";
    await holdBill({
      label: `${customerName} · ${cart.length} item(s)`,
      customer_id: customerId || null,
      discount_type: billDiscountType,
      discount_value: Number(billDiscountValue) || 0,
      round_off: roundOff,
      notes,
      items: cart.map((item) => ({
        product_id: item.product.id,
        quantity: item.quantity,
        discount_type: item.discountType,
        discount_value: item.discountValue,
      })),
    });

    toast.success("Bill placed on hold");
    resetCartState();
  };

  const handleResumeHeldBill = async (held: HeldBill) => {
    const restoredItems: CartItem[] = [];
    for (const item of held.items) {
      const prod = products.find((p) => p.id === item.product_id && p.is_active);
      if (!prod || prod.current_stock <= 0) continue;
      restoredItems.push({
        product: prod,
        quantity: Math.min(item.quantity, prod.current_stock),
        discountType: item.discount_type,
        discountValue: item.discount_value,
      });
    }

    setCart(restoredItems);
    setCustomerId(held.customer_id ?? "");
    setBillDiscountType(held.discount_type);
    setBillDiscountValue(String(held.discount_value));
    setRoundOff(held.round_off);
    setNotes(held.notes);
    await deleteHeldBill(held.id);
    setHeldModalOpen(false);
    toast.success("Resumed held bill");
  };

  const handleSaveQuickCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    setCustomerErrors({});
    const parsed = quickCustomerSchema.safeParse({
      name: newCustomerName,
      phone: newCustomerPhone,
      email: newCustomerEmail,
      address: newCustomerAddress,
      state: newCustomerState,
      gstin: newCustomerGstin,
      vehicle_number: newCustomerVehicle,
    });
    if (!parsed.success) {
      const next: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const k = String(issue.path[0] ?? "name");
        if (!next[k]) next[k] = issue.message;
      }
      setCustomerErrors(next);
      return;
    }

    setSavingCustomer(true);
    try {
      const created = await createCustomer(parsed.data);
      setCustomerId(created.id);
      setCustomerState(created.state || businessState);
      if (created.vehicle_number) setVehicleNumber(created.vehicle_number);
      setCustomerModalOpen(false);
      setNewCustomerName("");
      setNewCustomerPhone("");
      setNewCustomerEmail("");
      setNewCustomerAddress("");
      setNewCustomerState("Karnataka");
      setNewCustomerGstin("");
      setNewCustomerVehicle("");
      toast.success(`Customer "${created.name}" added`);
    } finally {
      setSavingCustomer(false);
    }
  };

  const renderCartPanel = () => (
    <form onSubmit={handleCheckout} className="space-y-4">
      {checkoutError && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-700"
        >
          {checkoutError}
        </div>
      )}

      {/* Customer Selector + Quick Add */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <label
            htmlFor="pos-customer"
            className="block text-sm font-medium text-slate-700 dark:text-slate-200"
          >
            Customer
          </label>
          <button
            type="button"
            onClick={() => setCustomerModalOpen(true)}
            className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-700 cursor-pointer"
          >
            <UserPlus className="h-3 w-3" />
            Add New Customer
          </button>
        </div>
        <Select
          id="pos-customer"
          value={customerId}
          onChange={(e) => {
            const nextId = e.target.value;
            setCustomerId(nextId);
            const selected = customers.find((c) => c.id === nextId);
            if (selected) {
              setCustomerState(selected.state || businessState);
              setVehicleNumber(selected.vehicle_number || "");
            } else {
              setCustomerState(businessState);
              setVehicleNumber("");
            }
          }}
          options={[
            { label: "Walk-in Customer", value: "" },
            ...customers.map((c) => ({
              label: `${c.name}${c.vehicle_number ? ` · ${c.vehicle_number}` : ""}${c.phone ? ` (${c.phone})` : ""}`,
              value: c.id,
            })),
          ]}
        />
        <div className="grid gap-2.5 sm:grid-cols-2 pt-1">
          <Input
            label="Vehicle No. (Optional)"
            value={vehicleNumber}
            onChange={(e) => setVehicleNumber(e.target.value.toUpperCase())}
            placeholder="e.g. KA-25-XX-0000"
          />
          <Select
            label="Customer State"
            value={customerState}
            onChange={(e) => setCustomerState(e.target.value)}
            options={INDIAN_STATES.map((s) => ({
              label: `${s.name} (${s.code})`,
              value: s.name,
            }))}
          />
        </div>
      </div>

      {/* Cart Items */}
      {cart.length === 0 ? (
        <EmptyState
          icon={<Receipt className="h-6 w-6" />}
          title="Cart is empty"
          description="Click a product or scan its barcode and press Enter."
          className="py-7"
        />
      ) : (
        <div className="max-h-72 space-y-2.5 overflow-y-auto pr-1">
          {cart.map((item) => {
            const breakdown = computeLineBreakdown(item);
            return (
              <div
                key={item.product.id}
                className="space-y-2 rounded-xl border border-slate-200/90 bg-slate-50/70 p-2.5 dark:border-slate-800 dark:bg-slate-800/40"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                      {item.product.name}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {formatCurrency(item.product.selling_price, currency)} · Tax{" "}
                      {item.product.tax_rate}%
                    </p>
                  </div>
                  <p className="text-xs font-bold text-indigo-600 dark:text-indigo-400">
                    {formatCurrency(breakdown.total, currency)}
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        updateCartQty(item.product.id, item.quantity - 1)
                      }
                      aria-label="Decrease quantity"
                      className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 cursor-pointer"
                    >
                      <Minus className="h-3 w-3" />
                    </button>
                    <input
                      type="number"
                      min="1"
                      max={item.product.current_stock}
                      value={item.quantity}
                      onChange={(e) =>
                        updateCartQty(item.product.id, Number(e.target.value))
                      }
                      aria-label={`Quantity for ${item.product.name}`}
                      className="h-7 w-12 rounded-lg border border-slate-200 bg-white text-center text-xs font-semibold dark:border-slate-700 dark:bg-slate-900"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        updateCartQty(item.product.id, item.quantity + 1)
                      }
                      aria-label="Increase quantity"
                      className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 cursor-pointer"
                    >
                      <Plus className="h-3 w-3" />
                    </button>
                  </div>

                  {/* Per-item discount */}
                  <div className="flex items-center gap-1">
                    <span className="text-[10px] text-slate-400">Disc:</span>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={item.discountValue}
                      onChange={(e) =>
                        updateItemDiscount(item.product.id, {
                          discountValue: Number(e.target.value) || 0,
                        })
                      }
                      aria-label={`Discount for ${item.product.name}`}
                      className="h-7 w-14 rounded-lg border border-slate-200 bg-white px-1.5 text-right text-xs dark:border-slate-700 dark:bg-slate-900"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        updateItemDiscount(item.product.id, {
                          discountType:
                            item.discountType === "fixed" ? "percent" : "fixed",
                        })
                      }
                      className="h-7 rounded-lg border border-slate-200 bg-white px-2 text-[11px] font-semibold text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 cursor-pointer"
                    >
                      {item.discountType === "percent" ? "%" : currency}
                    </button>
                    <button
                      type="button"
                      onClick={() => updateCartQty(item.product.id, 0)}
                      aria-label="Remove item"
                      className="flex h-7 w-7 items-center justify-center rounded-lg text-rose-500 hover:bg-rose-50 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Bill Discount + Payment */}
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="space-y-1.5">
          <label className="block text-sm font-medium text-slate-700 dark:text-slate-200">
            Bill Discount
          </label>
          <div className="flex gap-1">
            <Input
              type="number"
              min="0"
              step="0.01"
              value={billDiscountValue}
              onChange={(e) => setBillDiscountValue(e.target.value)}
            />
            <button
              type="button"
              onClick={() =>
                setBillDiscountType((prev) =>
                  prev === "fixed" ? "percent" : "fixed"
                )
              }
              className="h-10 shrink-0 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 cursor-pointer"
            >
              {billDiscountType === "percent" ? "%" : currency}
            </button>
          </div>
        </div>

        <Select
          label="Payment Method"
          value={paymentMethod}
          onChange={(e) => {
            const next = e.target.value as PaymentMethodDb;
            setPaymentMethod(next);
            if (next === "credit" && paymentStatus === "paid") {
              setPaymentStatus("pending");
            }
          }}
          options={[
            { label: "Cash", value: "cash" },
            { label: "UPI", value: "upi" },
            { label: "Card", value: "card" },
            { label: "Bank Transfer", value: "bank_transfer" },
            { label: "Credit (Pay Later)", value: "credit" },
          ]}
        />

        <Select
          label="Payment Status"
          value={paymentStatus}
          onChange={(e) => setPaymentStatus(e.target.value as PaymentStatusDb)}
          options={[
            { label: "Paid", value: "paid" },
            { label: "Partial", value: "partial" },
            { label: "Pending", value: "pending" },
          ]}
        />
      </div>

      {paymentStatus === "partial" && (
        <Input
          label="Amount Paid Now"
          type="number"
          min="0"
          step="0.01"
          value={amountPaid}
          onChange={(e) => setAmountPaid(e.target.value)}
          placeholder="0.00"
        />
      )}

      {paymentMethod === "cash" && paymentStatus === "paid" && (
        <div className="grid gap-3 sm:grid-cols-2">
          <Input
            label="Cash Received"
            type="number"
            min="0"
            step="0.01"
            value={cashReceived}
            onChange={(e) => setCashReceived(e.target.value)}
            placeholder={String(totals.grandTotal)}
          />
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-2 dark:border-emerald-900 dark:bg-emerald-950/30">
            <p className="text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
              Change to Return
            </p>
            <p className="text-base font-bold text-emerald-700 dark:text-emerald-300">
              {formatCurrency(totals.changeToReturn, currency)}
            </p>
          </div>
        </div>
      )}

      <div className="flex items-center justify-between">
        <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-300 cursor-pointer">
          <input
            type="checkbox"
            checked={roundOff}
            onChange={(e) => setRoundOff(e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 text-indigo-600"
          />
          Round off grand total
        </label>
        {cart.length > 0 && (
          <button
            type="button"
            onClick={resetCartState}
            className="text-xs font-medium text-rose-600 hover:underline cursor-pointer"
          >
            Clear Cart
          </button>
        )}
      </div>

      <Input
        label="Notes (Optional)"
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
        placeholder="Counter notes or delivery instructions..."
      />

      {/* Summary Box */}
      <div className="space-y-1.5 rounded-xl border border-slate-200 bg-slate-50/80 p-3.5 text-sm dark:border-slate-800 dark:bg-slate-800/50">
        <div className="flex justify-between text-slate-600 dark:text-slate-300">
          <span>Subtotal</span>
          <span>{formatCurrency(totals.netSubtotal, currency)}</span>
        </div>
        {totals.itemDiscounts > 0 && (
          <div className="flex justify-between text-xs text-emerald-600">
            <span>Item Discounts</span>
            <span>-{formatCurrency(totals.itemDiscounts, currency)}</span>
          </div>
        )}
        {(() => {
          const split = computeGstSplit(totals.tax, businessState, customerState);
          return split.taxType === "intra" ? (
            <>
              <div className="flex justify-between text-xs text-slate-500">
                <span>CGST (50%)</span>
                <span>{formatCurrency(split.cgst, currency)}</span>
              </div>
              <div className="flex justify-between text-xs text-slate-500">
                <span>SGST (50%)</span>
                <span>{formatCurrency(split.sgst, currency)}</span>
              </div>
            </>
          ) : (
            <div className="flex justify-between text-xs text-slate-500">
              <span>IGST (Inter-state)</span>
              <span>{formatCurrency(split.igst, currency)}</span>
            </div>
          );
        })()}
        {totals.billDiscount > 0 && (
          <div className="flex justify-between text-emerald-600">
            <span>Bill Discount</span>
            <span>-{formatCurrency(totals.billDiscount, currency)}</span>
          </div>
        )}
        {roundOff && totals.roundOffDelta !== 0 && (
          <div className="flex justify-between text-xs text-slate-500">
            <span>Round Off</span>
            <span>
              {totals.roundOffDelta > 0 ? "+" : ""}
              {totals.roundOffDelta.toFixed(2)}
            </span>
          </div>
        )}
        <div className="flex justify-between border-t border-slate-200 pt-2 text-base font-bold text-slate-900 dark:border-slate-700 dark:text-white">
          <span>Grand Total</span>
          <span className="text-indigo-600 dark:text-indigo-400">
            {formatCurrency(totals.grandTotal, currency)}
          </span>
        </div>
        {totals.due > 0 && (
          <div className="flex justify-between text-xs font-semibold text-amber-600">
            <span>Balance Due</span>
            <span>{formatCurrency(totals.due, currency)}</span>
          </div>
        )}
      </div>

      <div className="grid grid-cols-3 gap-2">
        <Button
          type="button"
          variant="outline"
          disabled={cart.length === 0}
          onClick={handleHoldBill}
          leftIcon={<PauseCircle className="h-4 w-4" />}
        >
          Hold
        </Button>
        <Button
          type="submit"
          size="lg"
          className="col-span-2"
          disabled={cart.length === 0}
          isLoading={submitting}
          leftIcon={<Receipt className="h-4 w-4" />}
        >
          Complete Sale (F9)
        </Button>
      </div>
    </form>
  );

  return (
    <div className="space-y-6 pb-20 lg:pb-0">
      <PageHeader
        title="POS — New Bill"
        description="F2: Search · Enter: Add barcode/SKU · F9: Complete Sale · Esc: Clear search"
        badge={<Badge variant="primary">Live POS</Badge>}
        actions={
          <Button
            variant="outline"
            onClick={() => setHeldModalOpen(true)}
            leftIcon={<Clock className="h-4 w-4" />}
          >
            Held Bills ({heldBills.length})
          </Button>
        }
      />

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Product Picker */}
        <div className="space-y-4 lg:col-span-7">
          <Card>
            <CardContent className="pt-5 space-y-4">
              <Input
                ref={searchInputRef}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={handleSearchKeyDown}
                placeholder="Search part name, SKU, brand, part #, car model, barcode (Enter to add)..."
                leftIcon={<Search className="h-4 w-4" />}
                aria-label="Search or scan barcode"
              />

              {/* Category Filter Chips */}
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedCategory("all")}
                  className={cn(
                    "rounded-full px-3 py-1 text-xs font-medium transition-colors cursor-pointer",
                    selectedCategory === "all"
                      ? "bg-indigo-600 text-white"
                      : "bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300"
                  )}
                >
                  All
                </button>
                {categories.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setSelectedCategory(cat.id)}
                    className={cn(
                      "rounded-full px-3 py-1 text-xs font-medium transition-colors cursor-pointer",
                      selectedCategory === cat.id
                        ? "bg-indigo-600 text-white"
                        : "bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300"
                    )}
                  >
                    {cat.name}
                  </button>
                ))}
              </div>

              {loading ? (
                <LoadingSkeleton className="h-72 w-full" />
              ) : filteredProducts.length === 0 ? (
                products.length === 0 ? (
                  <EmptyState
                    icon={<Receipt className="h-6 w-6" />}
                    title="No car parts in catalog yet"
                    description="Add active spare parts or accessories to start creating GST bills."
                    action={
                      <Link
                        href={adminPath("/products")}
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 text-xs font-medium text-white hover:bg-indigo-700"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Add Product
                      </Link>
                    }
                  />
                ) : (
                  <EmptyState
                    title="No matching active products"
                    description="Try another search query or category filter."
                  />
                )
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  {filteredProducts.map((product) => {
                    const outOfStock = product.current_stock <= 0;
                    const inCart = cart.find(
                      (c) => c.product.id === product.id
                    );
                    return (
                      <button
                        key={product.id}
                        type="button"
                        disabled={outOfStock}
                        onClick={() => addToCart(product)}
                        className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-3.5 text-left transition-all hover:border-indigo-300 hover:shadow-xs disabled:cursor-not-allowed disabled:opacity-55 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-indigo-700 cursor-pointer"
                      >
                        <div className="flex items-start gap-3">
                          <ProductThumbnail
                            src={product.image_url}
                            alt={product.name}
                            size="md"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-start justify-between gap-2">
                              <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                                {product.name}
                              </p>
                              <LowStockBadge status={product.stockStatus} />
                            </div>
                            <p className="mt-0.5 font-mono text-xs text-slate-400">
                              {product.sku}
                              {product.brand ? ` · ${product.brand}` : ""}
                              {product.part_number ? ` · #${product.part_number}` : ""}
                            </p>
                            {product.compatible_model && (
                              <p className="truncate text-[11px] text-slate-500">
                                Fits: {product.compatible_model}
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5 dark:border-slate-800">
                          <span className="text-sm font-bold text-indigo-600 dark:text-indigo-400">
                            {formatCurrency(product.selling_price, currency)}
                          </span>
                          <span className="text-xs text-slate-500">
                            {product.current_stock} {product.unit} left
                            {inCart ? ` (${inCart.quantity} in cart)` : ""}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Desktop Right Cart Panel */}
        <div className="hidden lg:block lg:col-span-5">
          <Card className="sticky top-20">
            <CardHeader className="border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center justify-between">
                <CardTitle className="flex items-center gap-2">
                  <ShoppingCart className="h-4 w-4 text-indigo-600" />
                  Current Bill
                </CardTitle>
                <Badge variant="primary">{cart.length} items</Badge>
              </div>
            </CardHeader>
            <CardContent className="pt-5">{renderCartPanel()}</CardContent>
          </Card>
        </div>
      </div>

      {/* Mobile Sticky Bottom Bar + Bottom Sheet Cart */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white p-3 shadow-lg lg:hidden dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-xs text-slate-500">{cart.length} item(s)</p>
            <p className="text-base font-bold text-indigo-600">
              {formatCurrency(totals.grandTotal, currency)}
            </p>
          </div>
          <Button
            onClick={() => setMobileCartOpen(true)}
            leftIcon={<ShoppingCart className="h-4 w-4" />}
          >
            View Cart &amp; Checkout
          </Button>
        </div>
      </div>

      {mobileCartOpen && (
        <div
          className="fixed inset-0 z-50 flex flex-col justify-end lg:hidden"
          role="dialog"
          aria-modal="true"
        >
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-[2px]"
            onClick={() => setMobileCartOpen(false)}
          />
          <div className="relative z-10 max-h-[88vh] overflow-y-auto rounded-t-2xl bg-white p-5 shadow-xl dark:bg-slate-900">
            <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
              <h2 className="text-base font-bold">Current Bill</h2>
              <button
                type="button"
                onClick={() => setMobileCartOpen(false)}
                aria-label="Close cart sheet"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {renderCartPanel()}
          </div>
        </div>
      )}

      {/* Held Bills Modal */}
      <ModalDialog
        open={heldModalOpen}
        onClose={() => setHeldModalOpen(false)}
        title="Held Bills"
        description="Resume a saved cart or discard it."
        size="md"
        footer={
          <Button variant="outline" onClick={() => setHeldModalOpen(false)}>
            Close
          </Button>
        }
      >
        {heldBills.length === 0 ? (
          <EmptyState
            title="No held bills"
            description="Use the Hold button on the POS cart to save an in-progress bill."
          />
        ) : (
          <div className="space-y-3">
            {heldBills.map((held) => (
              <div
                key={held.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 p-3 dark:border-slate-800"
              >
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">
                    {held.label}
                  </p>
                  <p className="text-xs text-slate-500">
                    Saved {formatShortDate(held.created_at)}
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <Button
                    size="sm"
                    onClick={() => void handleResumeHeldBill(held)}
                    leftIcon={<Play className="h-3.5 w-3.5" />}
                  >
                    Resume
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => void deleteHeldBill(held.id)}
                    className="text-rose-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </ModalDialog>

      {/* Quick Add Customer Modal */}
      <ModalDialog
        open={customerModalOpen}
        onClose={() => setCustomerModalOpen(false)}
        title="Add New Customer"
        size="sm"
        footer={
          <>
            <Button
              variant="outline"
              onClick={() => setCustomerModalOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              form="pos-customer-form"
              isLoading={savingCustomer}
            >
              Save Customer
            </Button>
          </>
        }
      >
        <form
          id="pos-customer-form"
          onSubmit={handleSaveQuickCustomer}
          className="space-y-4"
        >
          <Input
            label="Customer Name"
            value={newCustomerName}
            onChange={(e) => setNewCustomerName(e.target.value)}
            error={customerErrors.name}
            required
          />
          <Input
            label="Phone"
            value={newCustomerPhone}
            onChange={(e) => setNewCustomerPhone(e.target.value)}
          />
          <Input
            label="Email"
            type="email"
            value={newCustomerEmail}
            onChange={(e) => setNewCustomerEmail(e.target.value)}
            error={customerErrors.email}
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <Input
              label="Vehicle Number (Optional)"
              value={newCustomerVehicle}
              onChange={(e) =>
                setNewCustomerVehicle(e.target.value.toUpperCase())
              }
              placeholder="KA-25-XX-0000"
            />
            <Select
              label="State"
              value={newCustomerState}
              onChange={(e) => setNewCustomerState(e.target.value)}
              options={INDIAN_STATES.map((s) => ({
                label: `${s.name} (${s.code})`,
                value: s.name,
              }))}
            />
          </div>
          <Input
            label="Customer GSTIN (Optional)"
            value={newCustomerGstin}
            onChange={(e) => setNewCustomerGstin(e.target.value.toUpperCase())}
            placeholder="e.g. 29ABCDE1234F1Z5"
          />
          <Input
            label="Address"
            value={newCustomerAddress}
            onChange={(e) => setNewCustomerAddress(e.target.value)}
          />
        </form>
      </ModalDialog>

      {/* Sale Completed Success & Invoice Modal */}
      <ModalDialog
        open={Boolean(completedSale)}
        onClose={() => setCompletedSale(null)}
        title={
          completedSale
            ? `Sale Completed · ${completedSale.invoice_number}`
            : "Sale Completed"
        }
        size="xl"
        footer={
          <div className="print:hidden flex flex-wrap items-center justify-between gap-2 w-full">
            <div className="flex items-center gap-2 text-xs font-medium text-emerald-600">
              <CheckCircle2 className="h-4 w-4" />
              Stock deducted and invoice recorded!
            </div>
            <div className="flex items-center gap-2">
              <Link
                href={adminPath("/sales")}
                className="inline-flex h-9.5 items-center rounded-lg border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Go to Sales
              </Link>
              <Button onClick={() => setCompletedSale(null)}>New Bill</Button>
            </div>
          </div>
        }
      >
        {completedSale && <InvoiceDocument sale={completedSale} />}
      </ModalDialog>
    </div>
  );
}
