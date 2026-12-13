import type { Metadata } from "next";
import { ProductsWorkspace } from "@/components/products/products-workspace";
import { ServerRoleGate } from "@/components/auth/server-role-gate";

export const metadata: Metadata = {
  title: "Products",
};

export default function ProductsPage() {
  return (
    <ServerRoleGate action="view" resource="products" section="Products">
      <ProductsWorkspace />
    </ServerRoleGate>
  );
}
