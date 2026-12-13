import type { Metadata } from "next";
import { PosWorkspace } from "@/components/sales/pos-workspace";
import { ServerRoleGate } from "@/components/auth/server-role-gate";

export const metadata: Metadata = {
  title: "POS · New Bill",
};

export default function PosPage() {
  return (
    <ServerRoleGate action="view" resource="pos" section="POS Billing">
      <PosWorkspace />
    </ServerRoleGate>
  );
}
