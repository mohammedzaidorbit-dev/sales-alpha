import { demoStore, generateDemoId } from "@/lib/demo-store";
import { reconcileLowStockAlerts } from "@/lib/services/notifications";
import type {
  NotificationRow,
  PaymentStatusDb,
  PurchaseItemRow,
  PurchaseRow,
  StockMovementRow,
} from "@/types/database";

export interface PurchaseItemInput {
  product_id: string;
  quantity: number;
  purchase_price: number;
  tax_rate: number;
}

export interface CreatePurchaseInput {
  supplier_id: string | null;
  invoice_number: string;
  purchase_date: string;
  discount_amount?: number;
  payment_status: PaymentStatusDb;
  amount_paid?: number;
  notes?: string | null;
  update_product_prices?: boolean;
  items: PurchaseItemInput[];
}

export interface PurchaseWithDetails extends PurchaseRow {
  supplierName: string;
  supplierPhone: string | null;
  supplierEmail: string | null;
  supplierAddress: string | null;
  supplierGst: string | null;
  createdByName: string;
  items: Array<
    PurchaseItemRow & {
      productName: string;
      productSku: string;
      unit: string;
    }
  >;
}

function hydratePurchase(purchase: PurchaseRow): PurchaseWithDetails {
  const { purchaseItems, suppliers, products, users } = demoStore.getState();
  const supplier = suppliers.find((s) => s.id === purchase.supplier_id);
  const creator = users.find((u) => u.id === purchase.user_id);

  const items = purchaseItems
    .filter((item) => item.purchase_id === purchase.id)
    .map((item) => {
      const product = products.find((p) => p.id === item.product_id);
      return {
        ...item,
        productName: product?.name ?? "Unknown Product",
        productSku: product?.sku ?? "—",
        unit: product?.unit ?? "pcs",
      };
    });

  return {
    ...purchase,
    supplierName: supplier?.name ?? "Direct Supplier",
    supplierPhone: supplier?.phone ?? null,
    supplierEmail: supplier?.email ?? null,
    supplierAddress: supplier?.address ?? null,
    supplierGst: supplier?.gst_number ?? null,
    createdByName: creator?.profile.full_name ?? "Owner",
    items,
  };
}

export function generateNextPurchaseNumber(): string {
  const { purchases } = demoStore.getState();
  const next = 100 + purchases.length + 1;
  return `PO-2026-0${next}`;
}

/**
 * Future Supabase integration: replace demoStore calls with
 * supabase.rpc("create_purchase_atomic", ...) and purchases queries.
 */
export async function listPurchases(): Promise<PurchaseWithDetails[]> {
  const { purchases } = demoStore.getState();
  return purchases
    .map(hydratePurchase)
    .sort(
      (a, b) =>
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    );
}

export async function getPurchaseById(
  id: string
): Promise<PurchaseWithDetails | null> {
  const { purchases } = demoStore.getState();
  const found = purchases.find((p) => p.id === id);
  return found ? hydratePurchase(found) : null;
}

export async function createPurchase(
  input: CreatePurchaseInput
): Promise<PurchaseWithDetails> {
  if (input.items.length === 0) {
    throw new Error("Add at least one product to the purchase order.");
  }

  const state = demoStore.getState();
  const invoiceNumber = input.invoice_number.trim();
  if (!invoiceNumber) {
    throw new Error("Supplier invoice number is required.");
  }

  const duplicateInvoice = state.purchases.some(
    (p) => p.invoice_number.toLowerCase() === invoiceNumber.toLowerCase()
  );
  if (duplicateInvoice) {
    throw new Error(`Purchase invoice "${invoiceNumber}" already exists.`);
  }

  const seenProductIds = new Set<string>();
  for (const item of input.items) {
    if (seenProductIds.has(item.product_id)) {
      throw new Error("Duplicate products are not allowed in the same purchase.");
    }
    seenProductIds.add(item.product_id);
    if (item.quantity <= 0) {
      throw new Error("Purchase item quantity must be greater than zero.");
    }
    if (item.purchase_price < 0) {
      throw new Error("Purchase price cannot be negative.");
    }
  }

  const now = new Date().toISOString();
  const purchaseId = generateDemoId("pur");
  let subtotal = 0;
  let taxAmount = 0;

  const newItems: PurchaseItemRow[] = [];
  const newMovements: StockMovementRow[] = [];
  const stockIncrements = new Map<string, { qty: number; cost: number }>();

  for (const item of input.items) {
    const lineSub = Number((item.quantity * item.purchase_price).toFixed(2));
    const lineTax = Number((lineSub * (item.tax_rate / 100)).toFixed(2));
    const lineTotal = Number((lineSub + lineTax).toFixed(2));

    subtotal += lineSub;
    taxAmount += lineTax;

    newItems.push({
      id: generateDemoId("pi"),
      purchase_id: purchaseId,
      product_id: item.product_id,
      quantity: item.quantity,
      purchase_price: item.purchase_price,
      tax_rate: item.tax_rate,
      line_total: lineTotal,
    });

    stockIncrements.set(item.product_id, {
      qty: item.quantity,
      cost: item.purchase_price,
    });

    newMovements.push({
      id: generateDemoId("mov"),
      business_id: state.business.id,
      product_id: item.product_id,
      movement_type: "purchase",
      quantity_change: item.quantity,
      reference_id: purchaseId,
      reference_type: "purchase",
      note: `Purchase Invoice ${invoiceNumber}`,
      user_id: state.activeUserId,
      created_at: now,
    });
  }

  const discountAmount = Math.max(Number(input.discount_amount ?? 0), 0);
  const totalAmount = Number(
    Math.max(subtotal + taxAmount - discountAmount, 0).toFixed(2)
  );
  const amountPaid =
    input.payment_status === "paid"
      ? totalAmount
      : input.payment_status === "pending"
        ? 0
        : Number(
            Math.min(
              Math.max(Number(input.amount_paid ?? 0), 0),
              totalAmount
            ).toFixed(2)
          );
  const dueAmount = Number(Math.max(totalAmount - amountPaid, 0).toFixed(2));
  const resolvedStatus: PaymentStatusDb =
    dueAmount === 0 ? "paid" : amountPaid > 0 ? "partial" : "pending";

  const createdPurchase: PurchaseRow = {
    id: purchaseId,
    business_id: state.business.id,
    supplier_id: input.supplier_id,
    user_id: state.activeUserId,
    invoice_number: invoiceNumber,
    purchase_date: input.purchase_date,
    subtotal: Number(subtotal.toFixed(2)),
    discount_amount: Number(discountAmount.toFixed(2)),
    tax_amount: Number(taxAmount.toFixed(2)),
    total_amount: totalAmount,
    payment_status: resolvedStatus,
    amount_paid: amountPaid,
    due_amount: dueAmount,
    notes: input.notes?.trim() || null,
    is_cancelled: false,
    cancelled_at: null,
    cancellation_reason: null,
    created_at: now,
  };

  demoStore.setState((prev) => {
    const affectedIds: string[] = [];

    const nextProducts = prev.products.map((prod) => {
      const inc = stockIncrements.get(prod.id);
      if (!inc) return prod;
      affectedIds.push(prod.id);
      return {
        ...prod,
        current_stock: prod.current_stock + inc.qty,
        purchase_price: input.update_product_prices ? inc.cost : prod.purchase_price,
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

    const purchaseNotification: NotificationRow = {
      id: generateDemoId("notif"),
      business_id: prev.business.id,
      user_id: null,
      title: `Purchase saved · ${invoiceNumber}`,
      message: `${input.items.length} product line(s) added to stock (Total ${totalAmount.toFixed(2)}).`,
      type: "purchase",
      is_read: false,
      created_at: now,
    };

    return {
      ...prev,
      purchases: [createdPurchase, ...prev.purchases],
      purchaseItems: [...newItems, ...prev.purchaseItems],
      products: nextProducts,
      stockMovements: [...newMovements, ...prev.stockMovements],
      notifications: [purchaseNotification, ...reconciled.notifications],
      activeLowStockAlerts: reconciled.activeLowStockAlerts,
    };
  });

  const created = await getPurchaseById(purchaseId);
  if (!created) {
    throw new Error("Could not retrieve created purchase.");
  }
  return created;
}

export async function recordPurchasePayment(
  purchaseId: string,
  additionalPayment: number
): Promise<PurchaseWithDetails> {
  if (additionalPayment <= 0) {
    throw new Error("Payment amount must be greater than zero.");
  }

  const state = demoStore.getState();
  const target = state.purchases.find((p) => p.id === purchaseId);
  if (!target) {
    throw new Error("Purchase not found.");
  }
  if (target.is_cancelled) {
    throw new Error("Cannot record payment on a cancelled purchase.");
  }
  if (target.due_amount <= 0) {
    throw new Error("This purchase has no remaining due amount.");
  }
  if (additionalPayment > target.due_amount) {
    throw new Error(
      `Payment (${additionalPayment.toFixed(2)}) exceeds due amount (${target.due_amount.toFixed(2)}).`
    );
  }

  const nextPaid = Number((target.amount_paid + additionalPayment).toFixed(2));
  const nextDue = Number(Math.max(target.total_amount - nextPaid, 0).toFixed(2));
  const nextStatus: PaymentStatusDb = nextDue === 0 ? "paid" : "partial";
  const now = new Date().toISOString();

  demoStore.setState((prev) => ({
    ...prev,
    purchases: prev.purchases.map((p) =>
      p.id === purchaseId
        ? {
            ...p,
            amount_paid: nextPaid,
            due_amount: nextDue,
            payment_status: nextStatus,
          }
        : p
    ),
    notifications: [
      {
        id: generateDemoId("notif"),
        business_id: prev.business.id,
        user_id: null,
        title: `Supplier payment recorded · ${target.invoice_number}`,
        message: `Paid ${additionalPayment.toFixed(2)}. Remaining due: ${nextDue.toFixed(2)}.`,
        type: "purchase",
        is_read: false,
        created_at: now,
      },
      ...prev.notifications,
    ],
  }));

  const updated = await getPurchaseById(purchaseId);
  if (!updated) throw new Error("Purchase not found after update.");
  return updated;
}

export async function cancelPurchase(
  purchaseId: string,
  reason = "Cancelled by user"
): Promise<PurchaseWithDetails> {
  const state = demoStore.getState();
  const purchase = state.purchases.find((p) => p.id === purchaseId);
  if (!purchase) {
    throw new Error("Purchase not found.");
  }
  if (purchase.is_cancelled) {
    throw new Error(`Purchase ${purchase.invoice_number} is already cancelled.`);
  }

  const items = state.purchaseItems.filter((i) => i.purchase_id === purchaseId);

  // Verify stock reversal will not make any product negative.
  for (const item of items) {
    const product = state.products.find((p) => p.id === item.product_id);
    if (!product) continue;
    if (product.current_stock - item.quantity < 0) {
      throw new Error(
        `Cannot cancel purchase ${purchase.invoice_number}: reversing ${item.quantity} ${product.unit} of "${product.name}" would make stock negative (current stock: ${product.current_stock}).`
      );
    }
  }

  const now = new Date().toISOString();
  const deductMap = new Map<string, number>();
  const reversalMovements: StockMovementRow[] = [];

  for (const item of items) {
    deductMap.set(
      item.product_id,
      (deductMap.get(item.product_id) ?? 0) + item.quantity
    );
    reversalMovements.push({
      id: generateDemoId("mov"),
      business_id: state.business.id,
      product_id: item.product_id,
      movement_type: "adjustment",
      quantity_change: -item.quantity,
      reference_id: purchaseId,
      reference_type: "purchase_cancellation",
      note: `Cancelled purchase ${purchase.invoice_number}: ${reason}`,
      user_id: state.activeUserId,
      created_at: now,
    });
  }

  demoStore.setState((prev) => {
    const affectedIds: string[] = [];
    const nextProducts = prev.products.map((prod) => {
      const qty = deductMap.get(prod.id);
      if (!qty) return prod;
      affectedIds.push(prod.id);
      return {
        ...prod,
        current_stock: prod.current_stock - qty,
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
      purchases: prev.purchases.map((p) =>
        p.id === purchaseId
          ? {
              ...p,
              is_cancelled: true,
              cancelled_at: now,
              cancellation_reason: reason,
            }
          : p
      ),
      products: nextProducts,
      stockMovements: [...reversalMovements, ...prev.stockMovements],
      notifications: [
        {
          id: generateDemoId("notif"),
          business_id: prev.business.id,
          user_id: null,
          title: `Purchase cancelled · ${purchase.invoice_number}`,
          message: `Reversed stock for ${items.length} line item(s).`,
          type: "purchase",
          is_read: false,
          created_at: now,
        },
        ...reconciled.notifications,
      ],
      activeLowStockAlerts: reconciled.activeLowStockAlerts,
    };
  });

  const updated = await getPurchaseById(purchaseId);
  if (!updated) throw new Error("Purchase not found.");
  return updated;
}
