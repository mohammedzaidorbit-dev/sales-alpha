"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  Boxes,
  LayoutDashboard,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  Receipt,
  Settings,
  ShoppingBag,
  TrendingUp,
  Truck,
  Users,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { adminPath,  APP_BRAND, SIDEBAR_NAV_ITEMS   } from "@/lib/constants";
import { canAccessRoute, ROLE_LABELS } from "@/lib/auth/permissions";
import { Logo } from "@/components/shared/logo";
import { Badge } from "@/components/ui/badge";
import type { NavItem } from "@/types";
import type { UserRole } from "@/types/database";

const ICON_MAP: Record<NavItem["iconName"], React.ComponentType<{ className?: string }>> = {
  LayoutDashboard,
  Package,
  Boxes,
  ShoppingBag,
  Receipt,
  TrendingUp,
  Users,
  Truck,
  BarChart3,
  Settings,
};

interface SidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  userRole: UserRole;
  businessName: string;
  isDemoMode?: boolean;
}

export function Sidebar({
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  userRole,
  businessName,
  isDemoMode = false,
}: SidebarProps) {
  const pathname = usePathname();
  const visibleNavItems = React.useMemo(
    () => SIDEBAR_NAV_ITEMS.filter((item) => canAccessRoute(userRole, item.href)),
    [userRole]
  );

  const renderNavLinks = (isMobile = false) => {
    const isCollapsed = collapsed && !isMobile;

    return (
      <nav aria-label="Primary Navigation" className="flex-1 space-y-1 px-3 py-4 overflow-y-auto">
        {visibleNavItems.map((item) => {
          const Icon = ICON_MAP[item.iconName];
          const isActive =
            pathname === item.href ||
            (item.href !== adminPath("/dashboard") &&
              pathname.startsWith(`${item.href}/`));

          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={isMobile ? onCloseMobile : undefined}
              title={isCollapsed ? item.label : undefined}
              className={cn(
                "group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-150",
                isCollapsed && "justify-center px-2",
                isActive
                  ? "bg-indigo-50 text-indigo-700 shadow-2xs ring-1 ring-indigo-200/70 dark:bg-indigo-950/60 dark:text-indigo-300 dark:ring-indigo-800/60"
                  : "text-slate-600 hover:bg-slate-100/80 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/70 dark:hover:text-slate-100"
              )}
            >
              <Icon
                className={cn(
                  "h-4.5 w-4.5 shrink-0 transition-colors",
                  isActive
                    ? "text-indigo-600 dark:text-indigo-400"
                    : "text-slate-400 group-hover:text-slate-600 dark:text-slate-500 dark:group-hover:text-slate-300"
                )}
              />
              {!isCollapsed && (
                <>
                  <span className="flex-1 truncate">{item.label}</span>
                  {item.badge && (
                    <span
                      className={cn(
                        "rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide",
                        isActive
                          ? "bg-indigo-600 text-white"
                          : "bg-indigo-50 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-300"
                      )}
                    >
                      {item.badge}
                    </span>
                  )}
                </>
              )}
            </Link>
          );
        })}
      </nav>
    );
  };

  return (
    <>
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          "print:hidden hidden lg:flex lg:flex-col lg:shrink-0 border-r border-slate-200 bg-white transition-all duration-200 dark:border-slate-800 dark:bg-slate-900",
          collapsed ? "lg:w-19" : "lg:w-64"
        )}
      >
        <div
          className={cn(
            "flex h-16 items-center border-b border-slate-100 px-4 dark:border-slate-800",
            collapsed ? "justify-center" : "justify-between"
          )}
        >
          <Logo collapsed={collapsed} showTagline={!collapsed} />
          {!collapsed && (
            <button
              type="button"
              onClick={onToggleCollapse}
              aria-label="Collapse sidebar"
              title="Collapse sidebar"
              className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200 cursor-pointer"
            >
              <PanelLeftClose className="h-4 w-4" />
            </button>
          )}
        </div>

        {collapsed && (
          <div className="flex justify-center border-b border-slate-100 py-2.5 dark:border-slate-800">
            <button
              type="button"
              onClick={onToggleCollapse}
              aria-label="Expand sidebar"
              title="Expand sidebar"
              className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200 cursor-pointer"
            >
              <PanelLeftOpen className="h-4 w-4" />
            </button>
          </div>
        )}

        {renderNavLinks(false)}

        {!collapsed && (
          <div className="border-t border-slate-100 p-3.5 dark:border-slate-800">
            <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/70">
              <div className="flex items-center justify-between gap-2">
                <p className="truncate text-xs font-semibold text-slate-800 dark:text-slate-100">
                  {businessName}
                </p>
                <Badge variant="primary">{ROLE_LABELS[userRole]}</Badge>
              </div>
              <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                {APP_BRAND.name} · {isDemoMode ? "Demo workspace" : "Protected session"}
              </p>
            </div>
          </div>
        )}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden" role="dialog" aria-modal="true">
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-[2px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 flex w-72 max-w-[85vw] flex-col bg-white shadow-xl dark:bg-slate-900">
            <div className="flex h-16 items-center justify-between border-b border-slate-100 px-4 dark:border-slate-800">
              <Logo showTagline />
              <button
                type="button"
                onClick={onCloseMobile}
                aria-label="Close navigation menu"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {renderNavLinks(true)}
            <div className="border-t border-slate-100 p-4 dark:border-slate-800">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {APP_BRAND.name} — {APP_BRAND.tagline}
              </p>
            </div>
          </aside>
        </div>
      )}
    </>
  );
}
