import { demoStore, generateDemoId } from "@/lib/demo-store";
import type {
  ActiveAlertEntry,
  DemoStoreState,
  WorkspaceSettings,
} from "@/lib/demo-data";
import type { NotificationRow, ProductRow } from "@/types/database";

export interface ReconcileAlertsResult {
  notifications: NotificationRow[];
  activeLowStockAlerts: Record<string, ActiveAlertEntry>;
}

/**
 * Keeps low-stock / out-of-stock alerts strictly synchronized with product
 * stock transitions: creates one unread alert when a product drops to or
 * below its reorder threshold, prevents duplicate alerts while already active,
 * upgrades low_stock -> out_of_stock if needed, and auto-resolves when stock
 * rises above reorder_level.
 */
export function reconcileLowStockAlerts(params: {
  prevNotifications: NotificationRow[];
  prevActiveAlerts: Record<string, ActiveAlertEntry>;
  nextProducts: ProductRow[];
  settings: WorkspaceSettings;
  affectedProductIds?: string[];
  now?: string;
}): ReconcileAlertsResult {
  const {
    prevNotifications,
    prevActiveAlerts,
    nextProducts,
    settings,
    affectedProductIds,
    now = new Date().toISOString(),
  } = params;

  const targetIds = affectedProductIds
    ? new Set(affectedProductIds)
    : new Set(nextProducts.map((p) => p.id));

  let notifications = [...prevNotifications];
  const activeLowStockAlerts: Record<string, ActiveAlertEntry> = {
    ...prevActiveAlerts,
  };

  for (const product of nextProducts) {
    if (!targetIds.has(product.id)) continue;

    const threshold = product.reorder_level ?? settings.defaultReorderLevel;
    const existingEntry = activeLowStockAlerts[product.id];
    const isLowOrOut = product.is_active && product.current_stock <= threshold;

    if (isLowOrOut) {
      if (!settings.lowStockAlertsEnabled) continue;

      const nextLevel: "low_stock" | "out_of_stock" =
        product.current_stock <= 0 ? "out_of_stock" : "low_stock";
      const nextTitle =
        nextLevel === "out_of_stock"
          ? `Out of stock: ${product.name}`
          : `Low stock alert: ${product.name}`;
      const nextMessage = `SKU ${product.sku}: ${product.current_stock} ${product.unit} left (reorder level: ${threshold} ${product.unit}).`;

      const existingNotifIdx = existingEntry
        ? notifications.findIndex((n) => n.id === existingEntry.notificationId)
        : -1;

      if (existingEntry && existingNotifIdx !== -1) {
        // Avoid duplicate notifications while alert is active; escalate if status worsened
        notifications = notifications.map((n, idx) =>
          idx === existingNotifIdx
            ? {
                ...n,
                title: nextTitle,
                message: nextMessage,
                is_read:
                  existingEntry.status !== nextLevel ? false : n.is_read,
                created_at:
                  existingEntry.status !== nextLevel ? now : n.created_at,
              }
            : n
        );
        activeLowStockAlerts[product.id] = {
          notificationId: existingEntry.notificationId,
          status: nextLevel,
        };
      } else {
        const newId = generateDemoId("notif");
        notifications.unshift({
          id: newId,
          business_id: product.business_id,
          user_id: null,
          title: nextTitle,
          message: nextMessage,
          type: "low_stock",
          is_read: false,
          created_at: now,
        });
        activeLowStockAlerts[product.id] = {
          notificationId: newId,
          status: nextLevel,
        };
      }
    } else if (existingEntry) {
      // Auto-resolve alert once stock rises back above reorder_level
      notifications = notifications.map((n) =>
        n.id === existingEntry.notificationId
          ? {
              ...n,
              title: n.title.startsWith("[Resolved]")
                ? n.title
                : `[Resolved] ${product.name}`,
              message: `Restocked to ${product.current_stock} ${product.unit} (above reorder level ${threshold}).`,
              is_read: true,
            }
          : n
      );
      delete activeLowStockAlerts[product.id];
    }
  }

  return { notifications, activeLowStockAlerts };
}

/**
 * Future Supabase integration: replace demoStore calls with
 * supabase.from("notifications") queries scoped by RLS.
 */
export async function listNotifications(): Promise<NotificationRow[]> {
  const { notifications } = demoStore.getState();
  return [...notifications].sort(
    (a, b) =>
      new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  );
}

export async function markNotificationRead(id: string): Promise<void> {
  demoStore.setState((prev) => ({
    ...prev,
    notifications: prev.notifications.map((n) =>
      n.id === id ? { ...n, is_read: true } : n
    ),
  }));
}

export async function markAllNotificationsRead(): Promise<void> {
  demoStore.setState((prev) => ({
    ...prev,
    notifications: prev.notifications.map((n) => ({ ...n, is_read: true })),
  }));
}

export async function clearReadNotifications(): Promise<void> {
  demoStore.setState((prev) => {
    const remaining = prev.notifications.filter((n) => !n.is_read);
    const remainingIds = new Set(remaining.map((n) => n.id));
    const nextActiveAlerts: Record<string, ActiveAlertEntry> = {};
    for (const [productId, entry] of Object.entries(prev.activeLowStockAlerts)) {
      if (remainingIds.has(entry.notificationId)) {
        nextActiveAlerts[productId] = entry;
      }
    }
    return {
      ...prev,
      notifications: remaining,
      activeLowStockAlerts: nextActiveAlerts,
    };
  });
}

export interface EmailDigestLineItem {
  productId: string;
  name: string;
  sku: string;
  supplierName: string;
  currentStock: number;
  reorderLevel: number;
  unit: string;
  suggestedQty: number;
  estimatedCost: number;
  severity: "out_of_stock" | "low_stock";
}

export interface AlertEmailPreviewData {
  enabled: boolean;
  recipients: string;
  businessName: string;
  subject: string;
  generatedAt: string;
  outOfStockCount: number;
  lowStockCount: number;
  totalEstimatedReorderCost: number;
  items: EmailDigestLineItem[];
}

export async function getAlertEmailPreview(): Promise<AlertEmailPreviewData> {
  const state: DemoStoreState = demoStore.getState();
  const { products, suppliers, settings, business } = state;

  const alertProducts = products
    .filter((p) => {
      const threshold = p.reorder_level ?? settings.defaultReorderLevel;
      return p.is_active && p.current_stock <= threshold;
    })
    .sort((a, b) => a.current_stock - b.current_stock);

  const items: EmailDigestLineItem[] = alertProducts.map((p) => {
    const threshold = p.reorder_level ?? settings.defaultReorderLevel;
    const supplier = suppliers.find((s) => s.id === p.supplier_id);
    const suggestedQty = Math.max(threshold * 2 - p.current_stock, 1);
    return {
      productId: p.id,
      name: p.name,
      sku: p.sku,
      supplierName: supplier?.name ?? "Unassigned",
      currentStock: p.current_stock,
      reorderLevel: threshold,
      unit: p.unit,
      suggestedQty,
      estimatedCost: Number((suggestedQty * p.purchase_price).toFixed(2)),
      severity: p.current_stock <= 0 ? "out_of_stock" : "low_stock",
    };
  });

  const outOfStockCount = items.filter(
    (i) => i.severity === "out_of_stock"
  ).length;
  const lowStockCount = items.filter(
    (i) => i.severity === "low_stock"
  ).length;
  const totalEstimatedReorderCost = Number(
    items.reduce((sum, i) => sum + i.estimatedCost, 0).toFixed(2)
  );

  return {
    enabled: settings.lowStockAlertsEnabled,
    recipients:
      settings.alertEmailRecipients ||
      business.email ||
      "Not configured",
    businessName: business.name,
    subject: `[AlphaStock Alert] ${outOfStockCount} Out-of-Stock & ${lowStockCount} Low-Stock Items Require Reorder`,
    generatedAt: new Date().toISOString(),
    outOfStockCount,
    lowStockCount,
    totalEstimatedReorderCost,
    items,
  };
}
