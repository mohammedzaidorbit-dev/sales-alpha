import type { Metadata } from "next";
import { CategoriesWorkspace } from "@/components/categories/categories-workspace";
import { ServerRoleGate } from "@/components/auth/server-role-gate";

export const metadata: Metadata = {
  title: "Categories",
};

export default function CategoriesPage() {
  return (
    <ServerRoleGate action="view" resource="categories" section="Categories">
      <CategoriesWorkspace />
    </ServerRoleGate>
  );
}
