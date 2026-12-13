import type { Metadata } from "next";
import { SalesWorkspace } from "@/components/sales/sales-workspace";
import { ServerRoleGate } from "@/components/auth/server-role-gate";

export const metadata: Metadata = {
  title: "Sales & Invoices",
};

export default function SalesPage() {
  return (
    <ServerRoleGate action="view" resource="sales" section="Sales & Invoices">
      <SalesWorkspace />
    </ServerRoleGate>
  );
}
