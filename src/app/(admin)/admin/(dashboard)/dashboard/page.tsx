import type { Metadata } from "next";
import { ServerRoleGate } from "@/components/auth/server-role-gate";
import { DashboardWorkspace } from "@/components/dashboard/dashboard-workspace";

export const metadata: Metadata = {
  title: "Dashboard",
};

export default function DashboardPage() {
  return (
    <ServerRoleGate action="view" resource="dashboard" section="Dashboard">
      <DashboardWorkspace />
    </ServerRoleGate>
  );
}
