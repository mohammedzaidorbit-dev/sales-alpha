import type { Metadata } from "next";
import { SuppliersWorkspace } from "@/components/suppliers/suppliers-workspace";
import { ServerRoleGate } from "@/components/auth/server-role-gate";

export const metadata: Metadata = {
  title: "Suppliers",
};

export default function SuppliersPage() {
  return (
    <ServerRoleGate action="view" resource="suppliers" section="Suppliers Management">
      <SuppliersWorkspace />
    </ServerRoleGate>
  );
}
