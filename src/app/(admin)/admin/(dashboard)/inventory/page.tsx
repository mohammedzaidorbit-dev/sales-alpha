import type { Metadata } from "next";
import { InventoryWorkspace } from "@/components/inventory/inventory-workspace";
import { ServerRoleGate } from "@/components/auth/server-role-gate";

export const metadata: Metadata = {
  title: "Inventory",
};

export default function InventoryPage() {
  return (
    <ServerRoleGate action="view" resource="inventory" section="Inventory & Stock Control">
      <InventoryWorkspace />
    </ServerRoleGate>
  );
}
