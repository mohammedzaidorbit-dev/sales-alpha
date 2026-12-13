"use client";

import * as React from "react";
import { Suspense } from "react";
import { WorkspaceSessionProvider } from "@/components/auth/workspace-session-context";
import { Sidebar } from "@/components/layout/sidebar";
import { Topbar } from "@/components/layout/topbar";
import { demoStore } from "@/lib/demo-store";
import type { UserRole } from "@/types/database";

interface DashboardShellProps {
  children: React.ReactNode;
  userId: string;
  businessName: string;
  currency?: string;
  userName: string;
  userEmail: string;
  userRole: UserRole;
}

export function DashboardShell({
  children,
  userId,
  businessName,
  currency = "INR",
  userName,
  userEmail,
  userRole,
}: DashboardShellProps) {
  const [sidebarCollapsed, setSidebarCollapsed] = React.useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);

  React.useEffect(() => {
    demoStore.hydrateFromStorage();
  }, []);

  const sessionValue = React.useMemo(
    () => ({
      userId,
      userName,
      userRole,
      businessName,
      currency,
    }),
    [userId, userName, userRole, businessName, currency]
  );

  return (
    <WorkspaceSessionProvider value={sessionValue}>
      <div className="flex min-h-screen w-full bg-background text-foreground">
        <Suspense
          fallback={
            <aside className="hidden lg:block lg:w-64 shrink-0 border-r border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900" />
          }
        >
          <Sidebar
            collapsed={sidebarCollapsed}
            onToggleCollapse={() => setSidebarCollapsed((prev) => !prev)}
            mobileOpen={mobileMenuOpen}
            onCloseMobile={() => setMobileMenuOpen(false)}
            userRole={userRole}
            businessName={businessName}
            isDemoMode={false}
          />
        </Suspense>

        <div className="flex min-w-0 flex-1 flex-col">
          <Topbar
            onOpenMobileMenu={() => setMobileMenuOpen(true)}
            businessName={businessName}
            userName={userName}
            userEmail={userEmail}
            userRole={userRole}
          />

          <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
            <div className="mx-auto w-full max-w-7xl">{children}</div>
          </main>
        </div>
      </div>
    </WorkspaceSessionProvider>
  );
}
