import { demoStore, generateDemoId } from "@/lib/demo-store";
import { hydrateSale, type SaleWithDetails } from "@/lib/services/sales";
import type { CustomerRow } from "@/types/database";

export interface CustomerInput {
  name: string;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
  state?: string | null;
  gstin?: string | null;
  vehicle_number?: string | null;
  car_model?: string | null;
}

export interface CustomerWithStats extends CustomerRow {
  totalOrders: number;
  totalSpent: number;
  lastPurchaseDate: string | null;
  outstandingDue: number;
}

export interface CustomerDetailData {
  customer: CustomerWithStats;
  sales: SaleWithDetails[];
}

function hydrateCustomer(customer: CustomerRow): CustomerWithStats {
  const { sales } = demoStore.getState();
  const customerSales = sales
    .filter((sale) => sale.customer_id === customer.id && !sale.is_cancelled)
    .sort(
      (a, b) =>
        new Date(b.sale_date).getTime() - new Date(a.sale_date).getTime()
    );

  return {
    ...customer,
    totalOrders: customerSales.length,
    totalSpent: customerSales.reduce((sum, sale) => sum + sale.total_amount, 0),
    lastPurchaseDate: customerSales[0]?.sale_date ?? null,
    outstandingDue: customerSales.reduce(
      (sum, sale) => sum + sale.due_amount,
      0
    ),
  };
}

/**
 * Future Supabase integration: replace demoStore calls with
 * supabase.from("customers") queries scoped by RLS.
 */
export async function listCustomers(): Promise<CustomerWithStats[]> {
  const { customers } = demoStore.getState();
  return customers
    .map(hydrateCustomer)
    .sort((a, b) => a.name.localeCompare(b.name));
}

export async function getCustomerById(
  id: string
): Promise<CustomerDetailData | null> {
  const { customers, sales } = demoStore.getState();
  const found = customers.find((c) => c.id === id);
  if (!found) return null;

  const customerSales: SaleWithDetails[] = sales
    .filter((s) => s.customer_id === id)
    .sort(
      (a, b) =>
        new Date(b.sale_date).getTime() - new Date(a.sale_date).getTime()
    )
    .map(hydrateSale);

  return {
    customer: hydrateCustomer(found),
    sales: customerSales,
  };
}

export async function createCustomer(input: CustomerInput): Promise<CustomerRow> {
  const state = demoStore.getState();
  const created: CustomerRow = {
    id: generateDemoId("cust"),
    business_id: state.business.id,
    name: input.name.trim(),
    phone: input.phone?.trim() || null,
    email: input.email?.trim() || null,
    address: input.address?.trim() || null,
    state: input.state?.trim() || "Karnataka",
    gstin: input.gstin?.trim().toUpperCase() || null,
    vehicle_number: input.vehicle_number?.trim().toUpperCase() || null,
    car_model: input.car_model?.trim() || null,
    created_at: new Date().toISOString(),
  };

  demoStore.setState((prev) => ({
    ...prev,
    customers: [created, ...prev.customers],
  }));

  return created;
}

export async function updateCustomer(
  id: string,
  input: CustomerInput
): Promise<CustomerRow> {
  let updatedRow: CustomerRow | null = null;

  demoStore.setState((prev) => ({
    ...prev,
    customers: prev.customers.map((cust) => {
      if (cust.id !== id) return cust;
      updatedRow = {
        ...cust,
        name: input.name.trim(),
        phone: input.phone?.trim() || null,
        email: input.email?.trim() || null,
        address: input.address?.trim() || null,
        state: input.state?.trim() || cust.state || "Karnataka",
        gstin:
          input.gstin !== undefined
            ? input.gstin?.trim().toUpperCase() || null
            : cust.gstin ?? null,
        vehicle_number:
          input.vehicle_number !== undefined
            ? input.vehicle_number?.trim().toUpperCase() || null
            : cust.vehicle_number ?? null,
        car_model:
          input.car_model !== undefined
            ? input.car_model?.trim() || null
            : cust.car_model ?? null,
      };
      return updatedRow;
    }),
  }));

  if (!updatedRow) {
    throw new Error("Customer not found.");
  }
  return updatedRow;
}

export async function deleteCustomer(id: string): Promise<void> {
  demoStore.setState((prev) => ({
    ...prev,
    customers: prev.customers.filter((cust) => cust.id !== id),
  }));
}
