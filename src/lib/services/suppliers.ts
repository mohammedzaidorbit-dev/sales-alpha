import { demoStore, generateDemoId } from "@/lib/demo-store";
import type { ProductRow, PurchaseRow, SupplierRow } from "@/types/database";

export interface SupplierInput {
  name: string;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
  gst_number?: string | null;
}

export interface SupplierWithStats extends SupplierRow {
  productCount: number;
  totalPurchasesCount: number;
  totalPurchasesAmount: number;
  totalPurchasesDue: number;
}

export interface SupplierDetailData {
  supplier: SupplierWithStats;
  products: ProductRow[];
  purchases: PurchaseRow[];
}

function hydrateSupplier(supplier: SupplierRow): SupplierWithStats {
  const { products, purchases } = demoStore.getState();
  const supProducts = products.filter((p) => p.supplier_id === supplier.id);
  const supPurchases = purchases.filter(
    (p) => p.supplier_id === supplier.id && !p.is_cancelled
  );

  return {
    ...supplier,
    productCount: supProducts.length,
    totalPurchasesCount: supPurchases.length,
    totalPurchasesAmount: supPurchases.reduce(
      (sum, p) => sum + p.total_amount,
      0
    ),
    totalPurchasesDue: supPurchases.reduce(
      (sum, p) => sum + (p.due_amount ?? 0),
      0
    ),
  };
}

/**
 * Future Supabase integration: replace demoStore calls with
 * supabase.from("suppliers") queries scoped by RLS.
 */
export async function listSuppliers(): Promise<SupplierWithStats[]> {
  const { suppliers } = demoStore.getState();
  return suppliers
    .map(hydrateSupplier)
    .sort((a, b) => a.name.localeCompare(b.name));
}

export async function getSupplierById(
  id: string
): Promise<SupplierDetailData | null> {
  const { suppliers, products, purchases } = demoStore.getState();
  const found = suppliers.find((s) => s.id === id);
  if (!found) return null;

  return {
    supplier: hydrateSupplier(found),
    products: products
      .filter((p) => p.supplier_id === id)
      .sort((a, b) => a.name.localeCompare(b.name)),
    purchases: purchases
      .filter((p) => p.supplier_id === id)
      .sort(
        (a, b) =>
          new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      ),
  };
}

export async function createSupplier(input: SupplierInput): Promise<SupplierRow> {
  const state = demoStore.getState();
  const created: SupplierRow = {
    id: generateDemoId("sup"),
    business_id: state.business.id,
    name: input.name.trim(),
    phone: input.phone?.trim() || null,
    email: input.email?.trim() || null,
    address: input.address?.trim() || null,
    gst_number: input.gst_number?.trim() || null,
    created_at: new Date().toISOString(),
  };

  demoStore.setState((prev) => ({
    ...prev,
    suppliers: [created, ...prev.suppliers],
  }));

  return created;
}

export async function updateSupplier(
  id: string,
  input: SupplierInput
): Promise<SupplierRow> {
  let updatedRow: SupplierRow | null = null;

  demoStore.setState((prev) => ({
    ...prev,
    suppliers: prev.suppliers.map((sup) => {
      if (sup.id !== id) return sup;
      updatedRow = {
        ...sup,
        name: input.name.trim(),
        phone: input.phone?.trim() || null,
        email: input.email?.trim() || null,
        address: input.address?.trim() || null,
        gst_number: input.gst_number?.trim() || null,
      };
      return updatedRow;
    }),
  }));

  if (!updatedRow) {
    throw new Error("Supplier not found.");
  }
  return updatedRow;
}

export async function deleteSupplier(id: string): Promise<void> {
  demoStore.setState((prev) => ({
    ...prev,
    suppliers: prev.suppliers.filter((sup) => sup.id !== id),
    products: prev.products.map((prod) =>
      prod.supplier_id === id ? { ...prod, supplier_id: null } : prod
    ),
  }));
}
