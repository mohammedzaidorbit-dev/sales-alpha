import type { Metadata } from "next";
import { ReportsWorkspace } from "@/components/reports/reports-workspace";
import { ServerRoleGate } from "@/components/auth/server-role-gate";

export const metadata: Metadata = {
  title: "Reports",
};

export default function ReportsPage() {
  return (
    <ServerRoleGate action="view" resource="reports" section="Sales & Inventory Reports">
      <ReportsWorkspace />
    </ServerRoleGate>
  );
}
