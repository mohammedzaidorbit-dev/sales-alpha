import type { Metadata } from "next";
import { CustomersWorkspace } from "@/components/customers/customers-workspace";
import { ServerRoleGate } from "@/components/auth/server-role-gate";

export const metadata: Metadata = {
  title: "Customers",
};

export default function CustomersPage() {
  return (
    <ServerRoleGate action="view" resource="customers" section="Customers">
      <CustomersWorkspace />
    </ServerRoleGate>
  );
}
