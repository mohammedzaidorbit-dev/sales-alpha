import type { Metadata } from "next";
import { Suspense } from "react";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { requireAuthenticatedWorkspace } from "@/lib/auth/server-guard";
import { LoadingSkeleton } from "@/components/ui";

export const metadata: Metadata = {
  title: {
    default: "Dashboard",
    template: "%s | AlphaStock",
  },
};

async function AuthenticatedDashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await requireAuthenticatedWorkspace();

  return (
    <DashboardShell
      userId={session.user.id}
      businessName={session.business.name}
      currency={session.business.currency || "INR"}
      userName={session.profile.full_name}
      userEmail={session.user.email ?? ""}
      userRole={session.role}
    >
      {children}
    </DashboardShell>
  );
}

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen bg-background p-6">
          <LoadingSkeleton className="h-[calc(100vh-3rem)] w-full rounded-2xl" />
        </div>
      }
    >
      <AuthenticatedDashboardLayout>{children}</AuthenticatedDashboardLayout>
    </Suspense>
  );
}
