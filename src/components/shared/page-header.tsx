"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronRight } from "lucide-react";
import { adminPath } from "@/lib/constants";
import { cn } from "@/lib/utils";

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

interface PageHeaderProps {
  title: string;
  description?: string;
  badge?: React.ReactNode;
  actions?: React.ReactNode;
  breadcrumbs?: BreadcrumbItem[];
  className?: string;
}

const SEGMENT_LABELS: Record<string, string> = {
  dashboard: "Dashboard",
  products: "Products",
  categories: "Categories",
  inventory: "Inventory",
  purchases: "Purchases",
  new: "New Purchase",
  pos: "POS · New Bill",
  sales: "Sales",
  customers: "Customers",
  suppliers: "Suppliers",
  reports: "Reports",
  notifications: "Notifications",
  settings: "Settings",
  "access-denied": "Access Denied",
};

function buildBreadcrumbs(pathname: string | null): BreadcrumbItem[] {
  if (!pathname) return [];
  const rawSegments = pathname.split("/").filter(Boolean);
  const segments = rawSegments[0] === "admin" ? rawSegments.slice(1) : rawSegments;
  if (segments.length === 0) return [];

  const items: BreadcrumbItem[] = [
    { label: "Dashboard", href: adminPath("/dashboard") },
  ];

  let acc = "";
  segments.forEach((seg, idx) => {
    acc += `/${seg}`;
    if (idx === 0 && seg === "dashboard") return;
    const label = SEGMENT_LABELS[seg] ?? (idx > 0 ? "Details" : seg);
    const isLast = idx === segments.length - 1;
    items.push({
      label,
      href: isLast ? undefined : adminPath(acc),
    });
  });

  return items;
}

export function PageHeader({
  title,
  description,
  badge,
  actions,
  breadcrumbs,
  className,
}: PageHeaderProps) {
  const pathname = usePathname();
  const resolvedBreadcrumbs = React.useMemo(
    () => breadcrumbs ?? buildBreadcrumbs(pathname),
    [breadcrumbs, pathname]
  );

  return (
    <div
      className={cn(
        "flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between",
        className
      )}
    >
      <div className="space-y-1.5">
        {resolvedBreadcrumbs.length > 0 && (
          <nav
            aria-label="Breadcrumb"
            className="flex flex-wrap items-center gap-1 text-xs text-slate-500 dark:text-slate-400"
          >
            {resolvedBreadcrumbs.map((crumb, idx) => (
              <React.Fragment key={`${crumb.label}-${idx}`}>
                {idx > 0 && (
                  <ChevronRight className="h-3 w-3 shrink-0 text-slate-400" aria-hidden="true" />
                )}
                {crumb.href ? (
                  <Link
                    href={crumb.href}
                    className="font-medium transition-colors hover:text-indigo-600 dark:hover:text-indigo-400"
                  >
                    {crumb.label}
                  </Link>
                ) : (
                  <span
                    aria-current="page"
                    className="font-semibold text-slate-700 dark:text-slate-200"
                  >
                    {crumb.label}
                  </span>
                )}
              </React.Fragment>
            ))}
          </nav>
        )}

        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            {title}
          </h1>
          {badge}
        </div>
        {description && (
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {description}
          </p>
        )}
      </div>

      {actions && (
        <div className="flex flex-wrap items-center gap-2.5">{actions}</div>
      )}
    </div>
  );
}
