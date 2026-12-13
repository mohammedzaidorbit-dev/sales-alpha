export type StockStatus = "in_stock" | "low_stock" | "out_of_stock";

export type BillStatus = "paid" | "pending" | "cancelled";

export type PaymentMethod = "Cash" | "Card" | "UPI" | "Bank Transfer";

export interface KpiMetric {
  id: string;
  label: string;
  value: string;
  change: string;
  trend: "up" | "down" | "neutral";
  helperText: string;
  tone: "indigo" | "emerald" | "amber" | "rose";
}

export interface MonthlySalesPoint {
  month: string;
  sales: number;
  target: number;
  bills: number;
}

export interface TopProductPoint {
  id: string;
  name: string;
  sku: string;
  category: string;
  unitsSold: number;
  revenue: number;
}

export interface LowStockAlertItem {
  id: string;
  name: string;
  sku: string;
  category: string;
  currentStock: number;
  reorderLevel: number;
  unit: string;
  supplierName: string;
  status: StockStatus;
}

export interface RecentBill {
  id: string;
  invoiceNumber: string;
  customerName: string;
  customerPhone: string;
  itemsCount: number;
  totalAmount: number;
  paymentMethod: PaymentMethod;
  status: BillStatus;
  issuedAt: string;
}

export interface NavItem {
  label: string;
  href: string;
  iconName:
    | "LayoutDashboard"
    | "Package"
    | "Boxes"
    | "ShoppingBag"
    | "Receipt"
    | "TrendingUp"
    | "Users"
    | "Truck"
    | "BarChart3"
    | "Settings";
  badge?: string;
}

export interface NotificationItem {
  id: string;
  title: string;
  description: string;
  time: string;
  type: "warning" | "success" | "info";
  unread: boolean;
}
