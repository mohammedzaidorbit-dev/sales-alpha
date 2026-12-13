import { demoStore, generateDemoId } from "@/lib/demo-store";
import { reconcileLowStockAlerts } from "@/lib/services/notifications";
import type { StockStatus } from "@/types";
import type {
  ProductRow,
  StockMovementRow,
  StockMovementType,
} from "@/types/database";

export interface ProductWithRelations extends ProductRow {
  categoryName: string;
  supplierName: string;
  stockStatus: StockStatus;
}

export interface ProductInput {
  name: string;
  sku: string;
  barcode?: string | null;
  brand?: string | null;
  compatible_model?: string | null;
  part_number?: string | null;
  hsn_code?: string | null;
  warranty_months?: number | null;
  category_id?: string | null;
  supplier_id?: string | null;
  unit: string;
  purchase_price: number;
  selling_price: number;
  tax_rate: number;
  current_stock: number;
  reorder_level: number;
  description?: string | null;
  image_url?: string | null;
  is_active?: boolean;
}

export interface StockAdjustmentInput {
  productId: string;
  movementType: Extract<StockMovementType, "adjustment" | "damage" | "return">;
  quantityDelta: number;
  reason?: string;
  note: string;
}

export interface StockMovementWithDetails extends StockMovementRow {
  productName: string;
  productSku: string;
  userName: string;
}

export function getProductStockStatus(product: {
  current_stock: number;
  reorder_level: number;
}): StockStatus {
  if (product.current_stock <= 0) return "out_of_stock";
  if (product.current_stock <= product.reorder_level) return "low_stock";
  return "in_stock";
}

function hydrateProduct(product: ProductRow): ProductWithRelations {
  const { categories, suppliers } = demoStore.getState();
  const category = categories.find((c) => c.id === product.category_id);
  const supplier = suppliers.find((s) => s.id === product.supplier_id);
  return {
    ...product,
    categoryName: category?.name ?? "Uncategorized",
    supplierName: supplier?.name ?? "Unassigned",
    stockStatus: getProductStockStatus(product),
  };
}

/**
 * Future Supabase integration: replace demoStore calls with
 * supabase.from("products") and stock_movements queries.
 */
export async function listProducts(): Promise<ProductWithRelations[]> {
  const { products } = demoStore.getState();
  return products.map(hydrateProduct).sort((a, b) => a.name.localeCompare(b.name));
}

export async function getProductById(
  id: string
): Promise<ProductWithRelations | null> {
  const { products } = demoStore.getState();
  const found = products.find((p) => p.id === id);
  return found ? hydrateProduct(found) : null;
}

export async function createProduct(input: ProductInput): Promise<ProductRow> {
  const state = demoStore.getState();
  const sku = input.sku.trim().toUpperCase();

  const duplicateSku = state.products.some(
    (p) => p.sku.toLowerCase() === sku.toLowerCase()
  );
  if (duplicateSku) {
    throw new Error(`SKU "${sku}" already exists in this business.`);
  }

  if (input.purchase_price < 0 || input.selling_price < 0) {
    throw new Error("Product prices cannot be negative.");
  }

  if (input.current_stock < 0) {
    throw new Error("Opening stock cannot be negative.");
  }

  const now = new Date().toISOString();
  const created: ProductRow = {
    id: generateDemoId("prod"),
    business_id: state.business.id,
    category_id: input.category_id || null,
    supplier_id: input.supplier_id || null,
    name: input.name.trim(),
    sku,
    barcode: input.barcode?.trim() || null,
    brand: input.brand?.trim() || null,
    compatible_model: input.compatible_model?.trim() || null,
    part_number: input.part_number?.trim() || null,
    hsn_code: input.hsn_code?.trim() || null,
    warranty_months:
      input.warranty_months !== undefined && input.warranty_months !== null
        ? Number(input.warranty_months)
        : null,
    description: input.description?.trim() || null,
    unit: input.unit.trim() || "Piece",
    purchase_price: Number(input.purchase_price),
    selling_price: Number(input.selling_price),
    tax_rate: Number(input.tax_rate),
    current_stock: Number(input.current_stock),
    reorder_level: Number(input.reorder_level),
    image_url: input.image_url?.trim() || null,
    is_active: input.is_active ?? true,
    created_at: now,
    updated_at: now,
  };

  demoStore.setState((prev) => {
    const nextMovements = [...prev.stockMovements];
    if (created.current_stock > 0) {
      nextMovements.unshift({
        id: generateDemoId("mov"),
        business_id: prev.business.id,
        product_id: created.id,
        movement_type: "adjustment",
        quantity_change: created.current_stock,
        reference_id: created.id,
        reference_type: "opening_stock",
        note: "Opening stock on product creation",
        user_id: prev.activeUserId,
        created_at: now,
      });
    }

    const nextProducts = [created, ...prev.products];
    const reconciled = reconcileLowStockAlerts({
      prevNotifications: prev.notifications,
      prevActiveAlerts: prev.activeLowStockAlerts,
      nextProducts,
      settings: prev.settings,
      affectedProductIds: [created.id],
      now,
    });

    return {
      ...prev,
      products: nextProducts,
      stockMovements: nextMovements,
      notifications: reconciled.notifications,
      activeLowStockAlerts: reconciled.activeLowStockAlerts,
    };
  });

  return created;
}

export async function updateProduct(
  id: string,
  input: ProductInput
): Promise<ProductRow> {
  const state = demoStore.getState();
  const sku = input.sku.trim().toUpperCase();

  const duplicateSku = state.products.some(
    (p) => p.id !== id && p.sku.toLowerCase() === sku.toLowerCase()
  );
  if (duplicateSku) {
    throw new Error(`SKU "${sku}" already exists in this business.`);
  }

  if (input.purchase_price < 0 || input.selling_price < 0) {
    throw new Error("Product prices cannot be negative.");
  }

  if (input.current_stock < 0) {
    throw new Error("Stock cannot be negative.");
  }

  const now = new Date().toISOString();
  let updatedRow: ProductRow | null = null;

  demoStore.setState((prev) => {
    const existing = prev.products.find((p) => p.id === id);
    const stockDiff = existing
      ? Number(input.current_stock) - existing.current_stock
      : 0;

    const nextProducts = prev.products.map((prod) => {
      if (prod.id !== id) return prod;
      updatedRow = {
        ...prod,
        category_id: input.category_id || null,
        supplier_id: input.supplier_id || null,
        name: input.name.trim(),
        sku,
        barcode: input.barcode?.trim() || null,
        brand: input.brand?.trim() || null,
        compatible_model: input.compatible_model?.trim() || null,
        part_number: input.part_number?.trim() || null,
        hsn_code: input.hsn_code?.trim() || null,
        warranty_months:
          input.warranty_months !== undefined && input.warranty_months !== null
            ? Number(input.warranty_months)
            : null,
        description: input.description?.trim() || null,
        unit: input.unit.trim() || "Piece",
        purchase_price: Number(input.purchase_price),
        selling_price: Number(input.selling_price),
        tax_rate: Number(input.tax_rate),
        current_stock: Number(input.current_stock),
        reorder_level: Number(input.reorder_level),
        image_url:
          input.image_url !== undefined
            ? input.image_url?.trim() || null
            : prod.image_url,
        is_active: input.is_active ?? prod.is_active,
        updated_at: now,
      };
      return updatedRow;
    });

    const nextMovements = [...prev.stockMovements];
    if (existing && stockDiff !== 0) {
      nextMovements.unshift({
        id: generateDemoId("mov"),
        business_id: prev.business.id,
        product_id: id,
        movement_type: "adjustment",
        quantity_change: stockDiff,
        reference_id: id,
        reference_type: "product_edit",
        note: "Stock updated from product form",
        user_id: prev.activeUserId,
        created_at: now,
      });
    }

    const reconciled = reconcileLowStockAlerts({
      prevNotifications: prev.notifications,
      prevActiveAlerts: prev.activeLowStockAlerts,
      nextProducts,
      settings: prev.settings,
      affectedProductIds: [id],
      now,
    });

    return {
      ...prev,
      products: nextProducts,
      stockMovements: nextMovements,
      notifications: reconciled.notifications,
      activeLowStockAlerts: reconciled.activeLowStockAlerts,
    };
  });

  if (!updatedRow) {
    throw new Error("Product not found.");
  }
  return updatedRow;
}

export async function toggleProductActive(
  id: string,
  isActive: boolean
): Promise<ProductRow> {
  const now = new Date().toISOString();
  let updatedRow: ProductRow | null = null;

  demoStore.setState((prev) => {
    const nextProducts = prev.products.map((prod) => {
      if (prod.id !== id) return prod;
      updatedRow = {
        ...prod,
        is_active: isActive,
        updated_at: now,
      };
      return updatedRow;
    });

    const reconciled = reconcileLowStockAlerts({
      prevNotifications: prev.notifications,
      prevActiveAlerts: prev.activeLowStockAlerts,
      nextProducts,
      settings: prev.settings,
      affectedProductIds: [id],
      now,
    });

    return {
      ...prev,
      products: nextProducts,
      notifications: reconciled.notifications,
      activeLowStockAlerts: reconciled.activeLowStockAlerts,
    };
  });

  if (!updatedRow) {
    throw new Error("Product not found.");
  }
  return updatedRow;
}

export async function deleteProduct(id: string): Promise<void> {
  demoStore.setState((prev) => ({
    ...prev,
    products: prev.products.filter((prod) => prod.id !== id),
  }));
}

export async function adjustProductStock(
  input: StockAdjustmentInput
): Promise<ProductRow> {
  if (input.quantityDelta === 0) {
    throw new Error("Adjustment quantity cannot be zero.");
  }

  const state = demoStore.getState();
  const target = state.products.find((p) => p.id === input.productId);
  if (!target) {
    throw new Error("Product not found.");
  }

  const nextStock = target.current_stock + input.quantityDelta;
  if (nextStock < 0) {
    throw new Error(
      `Cannot reduce stock below 0 (current: ${target.current_stock} ${target.unit}).`
    );
  }

  const now = new Date().toISOString();
  let updatedProduct: ProductRow | null = null;

  const formattedNote = input.reason
    ? `[${input.reason}] ${input.note.trim() || "Inventory adjustment"}`
    : input.note.trim() || "Manual inventory adjustment";

  demoStore.setState((prev) => {
    const nextProducts = prev.products.map((prod) => {
      if (prod.id !== input.productId) return prod;
      updatedProduct = {
        ...prod,
        current_stock: nextStock,
        updated_at: now,
      };
      return updatedProduct;
    });

    const movement: StockMovementRow = {
      id: generateDemoId("mov"),
      business_id: prev.business.id,
      product_id: input.productId,
      movement_type: input.movementType,
      quantity_change: input.quantityDelta,
      reference_id: null,
      reference_type: input.reason ?? "manual_adjustment",
      note: formattedNote,
      user_id: prev.activeUserId,
      created_at: now,
    };

    const reconciled = reconcileLowStockAlerts({
      prevNotifications: prev.notifications,
      prevActiveAlerts: prev.activeLowStockAlerts,
      nextProducts,
      settings: prev.settings,
      affectedProductIds: [input.productId],
      now,
    });

    return {
      ...prev,
      products: nextProducts,
      stockMovements: [movement, ...prev.stockMovements],
      notifications: reconciled.notifications,
      activeLowStockAlerts: reconciled.activeLowStockAlerts,
    };
  });

  if (!updatedProduct) {
    throw new Error("Unable to update product stock.");
  }
  return updatedProduct;
}

export async function listStockMovements(
  productId?: string
): Promise<StockMovementWithDetails[]> {
  const { stockMovements, products, users } = demoStore.getState();

  return stockMovements
    .filter((mov) => (!productId ? true : mov.product_id === productId))
    .map((mov) => {
      const product = products.find((p) => p.id === mov.product_id);
      const user = users.find((u) => u.id === mov.user_id);
      return {
        ...mov,
        productName: product?.name ?? "Deleted Product",
        productSku: product?.sku ?? "—",
        userName: user?.profile.full_name ?? "System",
      };
    })
    .sort(
      (a, b) =>
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    );
}
