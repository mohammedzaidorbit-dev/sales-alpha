import type { Metadata } from "next";
import { NewPurchaseWorkspace } from "@/components/purchases/new-purchase-workspace";
import { ServerRoleGate } from "@/components/auth/server-role-gate";

export const metadata: Metadata = {
  title: "New Purchase",
};

export default function NewPurchasePage() {
  return (
    <ServerRoleGate action="create" resource="purchases" section="New Purchase Order">
      <NewPurchaseWorkspace />
    </ServerRoleGate>
  );
}
