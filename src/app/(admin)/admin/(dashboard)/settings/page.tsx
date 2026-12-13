import type { Metadata } from "next";
import { SettingsWorkspace } from "@/components/settings/settings-workspace";
import { ServerRoleGate } from "@/components/auth/server-role-gate";

export const metadata: Metadata = {
  title: "Settings",
};

export default function SettingsPage() {
  return (
    <ServerRoleGate action="view" resource="settings" section="Workspace Settings">
      <SettingsWorkspace />
    </ServerRoleGate>
  );
}
