import type { Metadata } from "next";
import { NotificationsWorkspace } from "@/components/notifications/notifications-workspace";
import { ServerRoleGate } from "@/components/auth/server-role-gate";

export const metadata: Metadata = {
  title: "Notifications & Alerts",
};

export default function NotificationsPage() {
  return (
    <ServerRoleGate
      action="view"
      resource="notifications"
      section="Notifications & Alerts"
    >
      <NotificationsWorkspace />
    </ServerRoleGate>
  );
}
