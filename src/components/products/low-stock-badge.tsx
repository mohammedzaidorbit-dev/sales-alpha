import { Badge } from "@/components/ui";
import type { StockStatus } from "@/types";

const STOCK_STATUS_CONFIG: Record<
  StockStatus,
  { label: string; variant: "success" | "warning" | "danger" }
> = {
  in_stock: { label: "In Stock", variant: "success" },
  low_stock: { label: "Low Stock", variant: "warning" },
  out_of_stock: { label: "Out of Stock", variant: "danger" },
};

export function LowStockBadge({ status }: { status: StockStatus }) {
  const config = STOCK_STATUS_CONFIG[status];
  return (
    <Badge variant={config.variant} dot>
      {config.label}
    </Badge>
  );
}
