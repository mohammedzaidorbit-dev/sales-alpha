import type { Metadata } from "next";
import { PurchasesWorkspace } from "@/components/purchases/purchases-workspace";
import { ServerRoleGate } from "@/components/auth/server-role-gate";

export const metadata: Metadata = {
  title: "Purchases",
};

export default function PurchasesPage() {
  return (
    <ServerRoleGate action="view" resource="purchases" section="Purchase Orders">
      <PurchasesWorkspace />
    </ServerRoleGate>
  );
}
