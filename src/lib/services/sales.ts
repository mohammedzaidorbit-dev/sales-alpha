import { demoStore, generateDemoId } from "@/lib/demo-store";
import { reconcileLowStockAlerts } from "@/lib/services/notifications";
import { computeGstSplit } from "@/lib/utils/gst";
import type { HeldBill, SaleReturnRecord } from "@/lib/demo-data";
import type {
  NotificationRow,
  PaymentMethodDb,
  PaymentStatusDb,
  SaleItemRow,
  SaleRow,
  StockMovementRow,
  UserRole,
} from "@/types/database";

export interface SaleLineInput {
  product_id: string;
  quantity: number;
  unit_price?: number;
  discount_amount?: number;
  tax_rate?: number;
}

export interface CreateSaleInput {
  customer_id: string | null;
  customer_state?: string | null;
  customer_gstin?: string | null;
  vehicle_number?: string | null;
  invoice_number?: string;
  discount_amount?: number;
  round_off?: boolean;
  payment_method: PaymentMethodDb;
  payment_status: PaymentStatusDb;
  amount_paid?: number;
  notes?: string | null;
  items: SaleLineInput[];
}

export interface SaleWithDetails extends SaleRow {
  customerName: string;
  customerPhone: string;
  customerEmail: string | null;
  customerAddress: string | null;
  customerState: string;
  customerGstin: string | null;
  vehicleNumber: string | null;
  taxType: "intra" | "inter";
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  cashierName: string;
  items: SaleItemRow[];
  returns: SaleReturnRecord[];
  refundedTotal: number;
}

export function hydrateSale(sale: SaleRow): SaleWithDetails {
  const { saleItems, customers, users, saleReturns, business } =
    demoStore.getState();
  const customer = customers.find((c) => c.id === sale.customer_id);
  const cashier = users.find((u) => u.id === sale.user_id);
  const items = saleItems.filter((item) => item.sale_id === sale.id);
  const returns = saleReturns.filter((ret) => ret.sale_id === sale.id);
  const refundedTotal = returns.reduce((sum, r) => sum + r.total_refund, 0);

  const resolvedState =
    sale.customer_state || customer?.state || business.state || "Karnataka";
  const computedGst = computeGstSplit(
    sale.tax_amount,
    business.state || "Karnataka",
    resolvedState
  );

  return {
    ...sale,
    customerName: customer?.name ?? "Walk-in Customer",
    customerPhone: customer?.phone ?? "—",
    customerEmail: customer?.email ?? null,
    customerAddress: customer?.address ?? null,
    customerState: resolvedState,
    customerGstin: sale.customer_gstin ?? customer?.gstin ?? null,
    vehicleNumber: sale.vehicle_number ?? customer?.vehicle_number ?? null,
    taxType: sale.tax_type ?? computedGst.taxType,
    cgstAmount: sale.cgst_amount ?? computedGst.cgst,
    sgstAmount: sale.sgst_amount ?? computedGst.sgst,
    igstAmount: sale.igst_amount ?? computedGst.igst,
    cashierName: cashier?.profile.full_name ?? "Staff",
    items,
    returns,
    refundedTotal: Number(refundedTotal.toFixed(2)),
  };
}

export function generateNextInvoiceNumber(): string {
  const { sales, settings } = demoStore.getState();
  const prefix = (settings.invoicePrefix || "INV").trim() || "INV";
  const escaped = prefix.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const pattern = new RegExp(`^${escaped}-(\\d{6})$`);
  let seq = 1;
  for (const s of sales) {
    const match = pattern.exec(s.invoice_number);
    if (match) {
      seq = Math.max(seq, Number(match[1]) + 1);
    }
  }
  let candidate = `${prefix}-${String(seq).padStart(6, "0")}`;
  while (sales.some((s) => s.invoice_number === candidate)) {
    seq += 1;
    candidate = `${prefix}-${String(seq).padStart(6, "0")}`;
  }
  return candidate;
}

/**
 * Future Supabase integration: replace demoStore calls with
 * supabase.rpc("create_sale_atomic", ...) / cancel_sale_atomic and sales queries.
 */
export async function listSales(options?: {
  viewerRole?: UserRole;
  viewerUserId?: string;
}): Promise<SaleWithDetails[]> {
  const { sales, users, activeUserId } = demoStore.getState();
  const activeUser = users.find((u) => u.id === activeUserId);
  const role = options?.viewerRole ?? activeUser?.profile.role ?? "owner";
  const userId = options?.viewerUserId ?? activeUserId;

  return sales
    .filter((sale) => {
      if (role === "cashier") {
        return sale.user_id === userId;
      }
      return true;
    })
    .map(hydrateSale)
    .sort(
      (a, b) =>
        new Date(b.sale_date).getTime() - new Date(a.sale_date).getTime()
    );
}

export async function getSaleById(id: string): Promise<SaleWithDetails | null> {
  const { sales } = demoStore.getState();
  const found = sales.find((s) => s.id === id);
  return found ? hydrateSale(found) : null;
}

export async function createSale(
  input: CreateSaleInput
): Promise<SaleWithDetails> {
  if (input.items.length === 0) {
    throw new Error("Add at least one product to create a bill.");
  }

  const state = demoStore.getState();
  const now = new Date().toISOString();
  const saleId = generateDemoId("sale");
  const invoiceNumber =
    input.invoice_number?.trim() || generateNextInvoiceNumber();

  if (
    state.sales.some(
      (s) => s.invoice_number.toLowerCase() === invoiceNumber.toLowerCase()
    )
  ) {
    throw new Error(`Invoice number "${invoiceNumber}" already exists.`);
  }

  const requestedTotals = new Map<string, number>();
  for (const item of input.items) {
    if (item.quantity <= 0) {
      throw new Error("Item quantity must be greater than zero.");
    }
    requestedTotals.set(
      item.product_id,
      (requestedTotals.get(item.product_id) ?? 0) + item.quantity
    );
  }

  for (const [productId, totalQty] of requestedTotals.entries()) {
    const product = state.products.find((p) => p.id === productId);
    if (!product || !product.is_active) {
      throw new Error("One or more selected products are inactive or missing.");
    }
    if (product.current_stock < totalQty) {
      throw new Error(
        `Insufficient stock for ${product.name} (available: ${product.current_stock}, requested: ${totalQty}).`
      );
    }
  }

  let subtotal = 0;
  let taxTotal = 0;
  const newItems: SaleItemRow[] = [];
  const newMovements: StockMovementRow[] = [];

  for (const item of input.items) {
    const product = state.products.find((p) => p.id === item.product_id)!;
    const unitPrice = item.unit_price ?? product.selling_price;
    const itemDiscount = Math.max(item.discount_amount ?? 0, 0);
    const taxRate = item.tax_rate ?? product.tax_rate;

    const lineSubtotal = Math.max(item.quantity * unitPrice - itemDiscount, 0);
    const lineTax = Number((lineSubtotal * (taxRate / 100)).toFixed(2));
    const lineTotal = Number((lineSubtotal + lineTax).toFixed(2));

    subtotal += lineSubtotal;
    taxTotal += lineTax;

    newItems.push({
      id: generateDemoId("si"),
      sale_id: saleId,
      product_id: product.id,
      product_name: product.name,
      hsn_code: product.hsn_code ?? null,
      quantity: item.quantity,
      unit_price: unitPrice,
      cost_price: product.purchase_price,
      discount_amount: Number(itemDiscount.toFixed(2)),
      tax_rate: taxRate,
      line_total: lineTotal,
    });

    newMovements.push({
      id: generateDemoId("mov"),
      business_id: state.business.id,
      product_id: product.id,
      movement_type: "sale",
      quantity_change: -item.quantity,
      reference_id: saleId,
      reference_type: "sale",
      note: `POS Sale ${invoiceNumber}`,
      user_id: state.activeUserId,
      created_at: now,
    });
  }

  const invoiceDiscount = Math.max(input.discount_amount ?? 0, 0);
  const rawTotal = Math.max(subtotal + taxTotal - invoiceDiscount, 0);
  const totalAmount = input.round_off
    ? Math.round(rawTotal)
    : Number(rawTotal.toFixed(2));

  const amountPaid =
    input.payment_status === "paid"
      ? totalAmount
      : input.payment_status === "pending"
        ? 0
        : Number(
            Math.min(Math.max(input.amount_paid ?? 0, 0), totalAmount).toFixed(2)
          );
  const dueAmount = Number(Math.max(totalAmount - amountPaid, 0).toFixed(2));

  if (dueAmount > 0 && !input.customer_id) {
    throw new Error(
      "A customer must be selected whenever a bill has a due amount."
    );
  }

  const resolvedStatus: PaymentStatusDb =
    dueAmount === 0 ? "paid" : amountPaid > 0 ? "partial" : "pending";

  const selectedCustomer = state.customers.find(
    (c) => c.id === input.customer_id
  );
  const resolvedCustomerState =
    input.customer_state?.trim() ||
    selectedCustomer?.state ||
    state.business.state ||
    "Karnataka";
  const resolvedCustomerGstin =
    input.customer_gstin?.trim().toUpperCase() ||
    selectedCustomer?.gstin ||
    null;
  const resolvedVehicleNumber =
    input.vehicle_number?.trim().toUpperCase() ||
    selectedCustomer?.vehicle_number ||
    null;
  const gstSplit = computeGstSplit(
    taxTotal,
    state.business.state || "Karnataka",
    resolvedCustomerState
  );

  const newSale: SaleRow = {
    id: saleId,
    business_id: state.business.id,
    customer_id: input.customer_id,
    user_id: state.activeUserId,
    invoice_number: invoiceNumber,
    sale_date: now,
    subtotal: Number(subtotal.toFixed(2)),
    discount_amount: Number(invoiceDiscount.toFixed(2)),
    tax_amount: Number(taxTotal.toFixed(2)),
    total_amount: totalAmount,
    payment_method: input.payment_method,
    payment_status: resolvedStatus,
    amount_paid: amountPaid,
    due_amount: dueAmount,
    customer_state: resolvedCustomerState,
    customer_gstin: resolvedCustomerGstin,
    vehicle_number: resolvedVehicleNumber,
    tax_type: gstSplit.taxType,
    cgst_amount: gstSplit.cgst,
    sgst_amount: gstSplit.sgst,
    igst_amount: gstSplit.igst,
    notes: input.notes?.trim() || null,
    is_cancelled: false,
    cancelled_at: null,
    cancellation_reason: null,
    created_at: now,
  };

  demoStore.setState((prev) => {
    const affectedIds: string[] = [];
    const nextProducts = prev.products.map((prod) => {
      const deducted = requestedTotals.get(prod.id);
      if (!deducted) return prod;
      affectedIds.push(prod.id);
      return {
        ...prod,
        current_stock: prod.current_stock - deducted,
        updated_at: now,
      };
    });

    const reconciled = reconcileLowStockAlerts({
      prevNotifications: prev.notifications,
      prevActiveAlerts: prev.activeLowStockAlerts,
      nextProducts,
      settings: prev.settings,
      affectedProductIds: affectedIds,
      now,
    });

    const saleNotif: NotificationRow = {
      id: generateDemoId("notif"),
      business_id: prev.business.id,
      user_id: null,
      title: `Invoice ${invoiceNumber} created`,
      message: `POS bill recorded for ${totalAmount.toFixed(2)} via ${input.payment_method.toUpperCase()}.`,
      type: "sale",
      is_read: false,
      created_at: now,
    };

    const nextCustomers =
      input.customer_id && resolvedVehicleNumber
        ? prev.customers.map((c) =>
            c.id === input.customer_id
              ? { ...c, vehicle_number: resolvedVehicleNumber }
              : c
          )
        : prev.customers;

    return {
      ...prev,
      customers: nextCustomers,
      products: nextProducts,
      sales: [newSale, ...prev.sales],
      saleItems: [...newItems, ...prev.saleItems],
      stockMovements: [...newMovements, ...prev.stockMovements],
      notifications: [saleNotif, ...reconciled.notifications],
      activeLowStockAlerts: reconciled.activeLowStockAlerts,
    };
  });

  const created = await getSaleById(saleId);
  if (!created) {
    throw new Error("Could not load created invoice.");
  }
  return created;
}

export async function recordSalePayment(
  saleId: string,
  additionalPayment: number
): Promise<SaleWithDetails> {
  if (additionalPayment <= 0) {
    throw new Error("Payment amount must be greater than zero.");
  }

  const state = demoStore.getState();
  const sale = state.sales.find((s) => s.id === saleId);
  if (!sale) throw new Error("Sale not found.");
  if (sale.is_cancelled) {
    throw new Error("Cannot record payment on a cancelled invoice.");
  }
  if (sale.due_amount <= 0) {
    throw new Error("This invoice has no pending due amount.");
  }
  if (additionalPayment > sale.due_amount) {
    throw new Error(
      `Payment (${additionalPayment.toFixed(2)}) exceeds pending due (${sale.due_amount.toFixed(2)}).`
    );
  }

  const nextPaid = Number((sale.amount_paid + additionalPayment).toFixed(2));
  const nextDue = Number(Math.max(sale.total_amount - nextPaid, 0).toFixed(2));
  const nextStatus: PaymentStatusDb = nextDue === 0 ? "paid" : "partial";
  const now = new Date().toISOString();

  demoStore.setState((prev) => ({
    ...prev,
    sales: prev.sales.map((s) =>
      s.id === saleId
        ? {
            ...s,
            amount_paid: nextPaid,
            due_amount: nextDue,
            payment_status: nextStatus,
          }
        : s
    ),
    notifications: [
      {
        id: generateDemoId("notif"),
        business_id: prev.business.id,
        user_id: null,
        title: `Due payment received · ${sale.invoice_number}`,
        message: `Received ${additionalPayment.toFixed(2)}. Remaining due: ${nextDue.toFixed(2)}.`,
        type: "sale",
        is_read: false,
        created_at: now,
      },
      ...prev.notifications,
    ],
  }));

  const updated = await getSaleById(saleId);
  if (!updated) throw new Error("Sale not found.");
  return updated;
}

export async function cancelSale(
  saleId: string,
  reason = "Cancelled by staff",
  actorRole?: UserRole
): Promise<SaleWithDetails> {
  const state = demoStore.getState();
  const activeUser = state.users.find((u) => u.id === state.activeUserId);
  const role = actorRole ?? activeUser?.profile.role ?? "owner";

  if (role === "cashier") {
    throw new Error("Forbidden: Cashiers do not have permission to cancel sales.");
  }

  const sale = state.sales.find((s) => s.id === saleId);
  if (!sale) {
    throw new Error("Sale not found.");
  }
  if (sale.is_cancelled) {
    throw new Error(`Invoice ${sale.invoice_number} is already cancelled.`);
  }

  const now = new Date().toISOString();
  const items = state.saleItems.filter((item) => item.sale_id === saleId);
  const alreadyReturnedMap = new Map<string, number>();
  for (const ret of state.saleReturns.filter((r) => r.sale_id === saleId)) {
    for (const rItem of ret.items) {
      alreadyReturnedMap.set(
        rItem.sale_item_id,
        (alreadyReturnedMap.get(rItem.sale_item_id) ?? 0) + rItem.quantity
      );
    }
  }

  const restoreMap = new Map<string, number>();
  const returnMovements: StockMovementRow[] = [];

  for (const item of items) {
    const remainingQty = Math.max(
      item.quantity - (alreadyReturnedMap.get(item.id) ?? 0),
      0
    );
    if (remainingQty <= 0) continue;

    restoreMap.set(
      item.product_id,
      (restoreMap.get(item.product_id) ?? 0) + remainingQty
    );
    returnMovements.push({
      id: generateDemoId("mov"),
      business_id: state.business.id,
      product_id: item.product_id,
      movement_type: "return",
      quantity_change: remainingQty,
      reference_id: saleId,
      reference_type: "sale_cancellation",
      note: `${reason} (${sale.invoice_number})`,
      user_id: state.activeUserId,
      created_at: now,
    });
  }

  demoStore.setState((prev) => {
    const affectedIds = Array.from(restoreMap.keys());
    const nextProducts = prev.products.map((prod) => {
      const qty = restoreMap.get(prod.id);
      if (!qty) return prod;
      return {
        ...prod,
        current_stock: prod.current_stock + qty,
        updated_at: now,
      };
    });

    const reconciled = reconcileLowStockAlerts({
      prevNotifications: prev.notifications,
      prevActiveAlerts: prev.activeLowStockAlerts,
      nextProducts,
      settings: prev.settings,
      affectedProductIds: affectedIds,
      now,
    });

    return {
      ...prev,
      sales: prev.sales.map((s) =>
        s.id === saleId
          ? {
              ...s,
              due_amount: 0,
              is_cancelled: true,
              cancelled_at: now,
              cancellation_reason: reason,
            }
          : s
      ),
      products: nextProducts,
      stockMovements: [...returnMovements, ...prev.stockMovements],
      notifications: [
        {
          id: generateDemoId("notif"),
          business_id: prev.business.id,
          user_id: null,
          title: `Sale cancelled · ${sale.invoice_number}`,
          message: `Invoice cancelled and billed stock restored (${reason}).`,
          type: "sale",
          is_read: false,
          created_at: now,
        },
        ...reconciled.notifications,
      ],
      activeLowStockAlerts: reconciled.activeLowStockAlerts,
    };
  });

  const updated = await getSaleById(saleId);
  if (!updated) throw new Error("Sale not found.");
  return updated;
}

export async function returnSaleItems(
  saleId: string,
  itemsToReturn: Array<{ saleItemId: string; quantity: number }>,
  reason: string
): Promise<SaleReturnRecord> {
  const validLines = itemsToReturn.filter((i) => i.quantity > 0);
  if (validLines.length === 0) {
    throw new Error("Select at least one item quantity to return.");
  }

  const state = demoStore.getState();
  const sale = state.sales.find((s) => s.id === saleId);
  if (!sale) throw new Error("Sale not found.");
  if (sale.is_cancelled) {
    throw new Error("Cannot return items from a cancelled invoice.");
  }

  const saleLines = state.saleItems.filter((i) => i.sale_id === saleId);
  const existingReturns = state.saleReturns.filter((r) => r.sale_id === saleId);
  const alreadyReturned = new Map<string, number>();
  for (const ret of existingReturns) {
    for (const rItem of ret.items) {
      alreadyReturned.set(
        rItem.sale_item_id,
        (alreadyReturned.get(rItem.sale_item_id) ?? 0) + rItem.quantity
      );
    }
  }

  const now = new Date().toISOString();
  const returnId = generateDemoId("ret");
  const returnRecordItems: SaleReturnRecord["items"] = [];
  const restoreMap = new Map<string, number>();
  const movements: StockMovementRow[] = [];
  let totalRefund = 0;

  for (const req of validLines) {
    const line = saleLines.find((l) => l.id === req.saleItemId);
    if (!line) throw new Error("Selected sale item not found.");

    const prevReturned = alreadyReturned.get(line.id) ?? 0;
    const maxReturnable = line.quantity - prevReturned;
    if (req.quantity > maxReturnable) {
      throw new Error(
        `Cannot return ${req.quantity} of ${line.product_name} (returnable: ${maxReturnable}).`
      );
    }

    const perUnitTotal = line.line_total / line.quantity;
    const refundAmount = Number((perUnitTotal * req.quantity).toFixed(2));
    totalRefund += refundAmount;

    returnRecordItems.push({
      sale_item_id: line.id,
      product_id: line.product_id,
      product_name: line.product_name,
      quantity: req.quantity,
      refund_amount: refundAmount,
    });

    restoreMap.set(
      line.product_id,
      (restoreMap.get(line.product_id) ?? 0) + req.quantity
    );

    movements.push({
      id: generateDemoId("mov"),
      business_id: state.business.id,
      product_id: line.product_id,
      movement_type: "return",
      quantity_change: req.quantity,
      reference_id: saleId,
      reference_type: "sale_return",
      note: `Partial return (${sale.invoice_number}): ${reason.trim() || "Customer return"}`,
      user_id: state.activeUserId,
      created_at: now,
    });
  }

  const roundedRefund = Number(totalRefund.toFixed(2));
  const record: SaleReturnRecord = {
    id: returnId,
    sale_id: saleId,
    items: returnRecordItems,
    total_refund: roundedRefund,
    reason: reason.trim() || "Customer return",
    user_id: state.activeUserId,
    created_at: now,
  };

  demoStore.setState((prev) => {
    const affectedIds = Array.from(restoreMap.keys());
    const nextProducts = prev.products.map((prod) => {
      const qty = restoreMap.get(prod.id);
      if (!qty) return prod;
      return {
        ...prod,
        current_stock: prod.current_stock + qty,
        updated_at: now,
      };
    });

    const reconciled = reconcileLowStockAlerts({
      prevNotifications: prev.notifications,
      prevActiveAlerts: prev.activeLowStockAlerts,
      nextProducts,
      settings: prev.settings,
      affectedProductIds: affectedIds,
      now,
    });

    return {
      ...prev,
      saleReturns: [record, ...prev.saleReturns],
      sales: prev.sales.map((s) => {
        if (s.id !== saleId) return s;
        // Reduce pending due first if any, then keep totals consistent
        const nextDue = Number(
          Math.max(s.due_amount - roundedRefund, 0).toFixed(2)
        );
        const nextStatus: PaymentStatusDb =
          nextDue === 0 ? "paid" : s.amount_paid > 0 ? "partial" : "pending";
        return {
          ...s,
          due_amount: nextDue,
          payment_status: nextStatus,
        };
      }),
      products: nextProducts,
      stockMovements: [...movements, ...prev.stockMovements],
      notifications: [
        {
          id: generateDemoId("notif"),
          business_id: prev.business.id,
          user_id: null,
          title: `Items returned · ${sale.invoice_number}`,
          message: `Restored stock and recorded refund of ${roundedRefund.toFixed(2)}.`,
          type: "sale",
          is_read: false,
          created_at: now,
        },
        ...reconciled.notifications,
      ],
      activeLowStockAlerts: reconciled.activeLowStockAlerts,
    };
  });

  return record;
}

export async function listHeldBills(): Promise<HeldBill[]> {
  return [...demoStore.getState().heldBills].sort(
    (a, b) =>
      new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  );
}

export async function holdBill(
  bill: Omit<HeldBill, "id" | "created_at">
): Promise<HeldBill> {
  if (bill.items.length === 0) {
    throw new Error("Add at least one item before holding a bill.");
  }

  const created: HeldBill = {
    ...bill,
    id: generateDemoId("hold"),
    created_at: new Date().toISOString(),
  };

  demoStore.setState((prev) => ({
    ...prev,
    heldBills: [created, ...prev.heldBills],
  }));

  return created;
}

export async function deleteHeldBill(id: string): Promise<void> {
  demoStore.setState((prev) => ({
    ...prev,
    heldBills: prev.heldBills.filter((b) => b.id !== id),
  }));
}
