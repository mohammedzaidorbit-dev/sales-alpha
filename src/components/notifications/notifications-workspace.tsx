"use client";
import { adminPath } from "@/lib/constants";

import * as React from "react";
import Link from "next/link";
import toast from "react-hot-toast";
import {
  AlertTriangle,
  Bell,
  Check,
  CheckCheck,
  Mail,
  PackagePlus,
  ShoppingBag,
  Trash2,
  TrendingUp,
} from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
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
import { useHasMounted } from "@/hooks/use-has-mounted";
import { demoStore, useDemoStoreVersion } from "@/lib/demo-store";
import {
  clearReadNotifications,
  getAlertEmailPreview,
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  type AlertEmailPreviewData,
} from "@/lib/services/notifications";
import { cn, formatCurrency, formatDateTime } from "@/lib/utils";
import type { NotificationRow, NotificationType } from "@/types/database";

const TYPE_OPTIONS: Array<{ value: "all" | NotificationType; label: string }> = [
  { value: "all", label: "All Types" },
  { value: "low_stock", label: "Low Stock" },
  { value: "sale", label: "Sales" },
  { value: "purchase", label: "Purchases" },
  { value: "system", label: "System" },
];

export function NotificationsWorkspace() {
  const storeVersion = useDemoStoreVersion();

  const [notifications, setNotifications] = React.useState<NotificationRow[]>([]);
  const [emailPreview, setEmailPreview] =
    React.useState<AlertEmailPreviewData | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [typeFilter, setTypeFilter] = React.useState<"all" | NotificationType>(
    "all"
  );
  const [readFilter, setReadFilter] = React.useState<"all" | "unread" | "read">(
    "all"
  );
  const [emailModalOpen, setEmailModalOpen] = React.useState(false);

  const mounted = useHasMounted();
  const state = mounted ? demoStore.getState() : null;
  const currency = state?.business.currency || "INR";

  React.useEffect(() => {
    if (!mounted) return;
    let active = true;
    Promise.all([listNotifications(), getAlertEmailPreview()])
      .then(([rows, preview]) => {
        if (!active) return;
        setNotifications(rows);
        setEmailPreview(preview);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [mounted, storeVersion]);

  const filtered = React.useMemo(() => {
    return notifications.filter((item) => {
      const matchesType = typeFilter === "all" || item.type === typeFilter;
      const matchesRead =
        readFilter === "all" ||
        (readFilter === "unread" ? !item.is_read : item.is_read);
      return matchesType && matchesRead;
    });
  }, [notifications, typeFilter, readFilter]);

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  const handleMarkRead = async (id: string) => {
    await markNotificationRead(id);
    toast.success("Notification marked as read");
  };

  const handleMarkAllRead = async () => {
    await markAllNotificationsRead();
    toast.success("All notifications marked as read");
  };

  const handleClearRead = async () => {
    await clearReadNotifications();
    toast.success("Cleared read notifications");
  };

  const getTypeBadge = (item: NotificationRow) => {
    if (item.type === "low_stock") {
      const isOut = item.title.toLowerCase().includes("out of stock");
      const isResolved = item.title.startsWith("[Resolved]");
      if (isResolved) return <Badge variant="success">Resolved</Badge>;
      return (
        <Badge variant={isOut ? "danger" : "warning"}>
          {isOut ? "Out of Stock" : "Low Stock"}
        </Badge>
      );
    }
    if (item.type === "sale") return <Badge variant="primary">Sale</Badge>;
    if (item.type === "purchase") return <Badge variant="success">Purchase</Badge>;
    return <Badge>System</Badge>;
  };

  const getTypeIcon = (type: NotificationType) => {
    if (type === "low_stock") return AlertTriangle;
    if (type === "sale") return TrendingUp;
    if (type === "purchase") return ShoppingBag;
    return Bell;
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Notifications & Stock Alerts"
        description="Monitor live low-stock triggers, auto-resolved restocks, billing alerts, and owner email digests."
        badge={
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={unreadCount > 0 ? "danger" : "success"} dot>
              {unreadCount} unread
            </Badge>
            <Badge variant={emailPreview?.enabled ? "primary" : "default"}>
              Alerts {emailPreview?.enabled ? "Enabled" : "Paused"}
            </Badge>
          </div>
        }
        actions={
          <>
            <Button
              variant="outline"
              onClick={() => setEmailModalOpen(true)}
              leftIcon={<Mail className="h-4 w-4" />}
            >
              Email Alert Preview
            </Button>
            {unreadCount > 0 && (
              <Button
                variant="outline"
                onClick={handleMarkAllRead}
                leftIcon={<CheckCheck className="h-4 w-4" />}
              >
                Mark all read
              </Button>
            )}
            <Button
              variant="ghost"
              onClick={handleClearRead}
              leftIcon={<Trash2 className="h-4 w-4" />}
            >
              Clear Read
            </Button>
          </>
        }
      />

      {/* Alert Summary Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="p-5">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Out of Stock Alerts
            </p>
            <p className="mt-1.5 text-2xl font-bold text-rose-600">
              {emailPreview?.outOfStockCount ?? 0}
            </p>
            <p className="mt-1 text-xs text-slate-500">Products at 0 stock</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Low-Stock Warnings
            </p>
            <p className="mt-1.5 text-2xl font-bold text-amber-600">
              {emailPreview?.lowStockCount ?? 0}
            </p>
            <p className="mt-1 text-xs text-slate-500">At or below reorder level</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Unread Notifications
            </p>
            <p className="mt-1.5 text-2xl font-bold text-indigo-600">
              {unreadCount}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {notifications.length} total logged
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Filters + Notifications List */}
      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle>Notification Feed</CardTitle>
            <CardDescription>
              Duplicate low-stock alerts are suppressed automatically while active and auto-resolved on replenishment.
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="w-40">
              <Select
                value={typeFilter}
                onChange={(e) =>
                  setTypeFilter(e.target.value as "all" | NotificationType)
                }
                aria-label="Filter notifications by type"
                options={TYPE_OPTIONS}
              />
            </div>
            <div className="w-36">
              <Select
                value={readFilter}
                onChange={(e) =>
                  setReadFilter(e.target.value as "all" | "unread" | "read")
                }
                aria-label="Filter notifications by read status"
                options={[
                  { value: "all", label: "All Status" },
                  { value: "unread", label: "Unread Only" },
                  { value: "read", label: "Read Only" },
                ]}
              />
            </div>
          </div>
        </CardHeader>

        <CardContent>
          {loading ? (
            <LoadingSkeleton className="h-64 w-full" />
          ) : filtered.length === 0 ? (
            <EmptyState
              icon={<Bell className="h-6 w-6" />}
              title={
                notifications.length === 0
                  ? "No notifications yet"
                  : "No matching notifications"
              }
              description={
                notifications.length === 0
                  ? "Low-stock warnings, POS sales, and purchase updates will appear here."
                  : "Adjust filters or wait for new sales, purchases, or stock transitions."
              }
            />
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {filtered.map((item) => {
                const Icon = getTypeIcon(item.type);
                const isOut =
                  item.type === "low_stock" &&
                  item.title.toLowerCase().includes("out of stock");
                return (
                  <div
                    key={item.id}
                    className={cn(
                      "flex flex-col gap-3 rounded-xl px-4 py-3.5 transition-colors sm:flex-row sm:items-center sm:justify-between",
                      !item.is_read && "bg-indigo-50/40 dark:bg-indigo-950/20"
                    )}
                  >
                    <div className="flex items-start gap-3">
                      <span
                        className={cn(
                          "mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl",
                          item.type === "low_stock"
                            ? isOut
                              ? "bg-rose-100 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400"
                              : "bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-400"
                            : "bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400"
                        )}
                      >
                        <Icon className="h-4.5 w-4.5" />
                      </span>
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-sm font-semibold text-slate-900 dark:text-white">
                            {item.title}
                          </p>
                          {getTypeBadge(item)}
                          {!item.is_read && (
                            <span className="h-2 w-2 rounded-full bg-indigo-600" />
                          )}
                        </div>
                        <p className="text-xs text-slate-600 dark:text-slate-300">
                          {item.message}
                        </p>
                        <p className="text-[11px] text-slate-400">
                          {formatDateTime(item.created_at)}
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      {!item.is_read && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleMarkRead(item.id)}
                          leftIcon={<Check className="h-3.5 w-3.5" />}
                        >
                          Mark Read
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Simulated Owner Email Digest Preview Modal */}
      <ModalDialog
        open={emailModalOpen}
        onClose={() => setEmailModalOpen(false)}
        title="Simulated Owner Email Alert Preview"
        description="Preview of the automated daily low-stock digest generated from live store data (no real email is sent)."
        size="lg"
        footer={
          <Button variant="outline" onClick={() => setEmailModalOpen(false)}>
            Close Preview
          </Button>
        }
      >
        {emailPreview && (
          <div className="space-y-4">
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-xs space-y-1.5 dark:border-slate-800 dark:bg-slate-800/40">
              <p>
                <span className="font-semibold text-slate-500">Status:</span>{" "}
                <Badge variant={emailPreview.enabled ? "success" : "default"}>
                  {emailPreview.enabled
                    ? "Alert Digest Enabled"
                    : "Alerts Paused in Settings"}
                </Badge>
              </p>
              <p>
                <span className="font-semibold text-slate-500">To:</span>{" "}
                <span className="font-mono text-slate-800 dark:text-slate-200">
                  {emailPreview.recipients}
                </span>
              </p>
              <p>
                <span className="font-semibold text-slate-500">Subject:</span>{" "}
                <span className="font-semibold text-slate-900 dark:text-white">
                  {emailPreview.subject}
                </span>
              </p>
            </div>

            {emailPreview.items.length === 0 ? (
              <EmptyState
                icon={<PackagePlus className="h-6 w-6" />}
                title="No items in alert digest"
                description="All active products are currently above their reorder threshold."
              />
            ) : (
              <div className="space-y-3">
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  Hello {emailPreview.businessName} Owner,{" "}
                  <strong>{emailPreview.items.length}</strong> product(s) require
                  restocking (estimated PO budget:{" "}
                  <strong>
                    {formatCurrency(
                      emailPreview.totalEstimatedReorderCost,
                      currency
                    )}
                  </strong>
                  ).
                </p>

                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Product</TableHead>
                      <TableHead>Severity</TableHead>
                      <TableHead className="text-right">Stock</TableHead>
                      <TableHead className="text-right">Min</TableHead>
                      <TableHead className="text-right">Sug. Order</TableHead>
                      <TableHead className="text-right">Est. Cost</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {emailPreview.items.map((line) => (
                      <TableRow key={line.productId}>
                        <TableCell>
                          <p className="font-medium text-xs">{line.name}</p>
                          <p className="text-[11px] text-slate-400">
                            {line.sku} · {line.supplierName}
                          </p>
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant={
                              line.severity === "out_of_stock"
                                ? "danger"
                                : "warning"
                            }
                          >
                            {line.severity === "out_of_stock"
                              ? "Out of Stock"
                              : "Low Stock"}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right text-xs">
                          {line.currentStock} {line.unit}
                        </TableCell>
                        <TableCell className="text-right text-xs">
                          {line.reorderLevel}
                        </TableCell>
                        <TableCell className="text-right text-xs font-semibold">
                          {line.suggestedQty}
                        </TableCell>
                        <TableCell className="text-right text-xs font-semibold">
                          {formatCurrency(line.estimatedCost, currency)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>

                <div className="flex justify-end">
                  <Link
                    href={adminPath(`/purchases/new?productId=${emailPreview.items[0]?.productId ?? ""}`)}
                    onClick={() => setEmailModalOpen(false)}
                    className="inline-flex h-8.5 items-center gap-1.5 rounded-lg bg-indigo-600 px-3 text-xs font-medium text-white hover:bg-indigo-700"
                  >
                    <PackagePlus className="h-3.5 w-3.5" />
                    Start Reorder Purchase
                  </Link>
                </div>
              </div>
            )}
          </div>
        )}
      </ModalDialog>
    </div>
  );
}
