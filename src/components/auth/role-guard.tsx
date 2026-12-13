import * as React from "react";
import {
  can,
  type PermissionAction,
  type Resource,
} from "@/lib/auth/permissions";
import { AccessDenied } from "@/components/auth/access-denied";
import type { UserRole } from "@/types/database";

interface RoleGuardProps {
  role: UserRole | null | undefined;
  action: PermissionAction;
  resource: Resource;
  section?: string;
  hideWhenDenied?: boolean;
  fallback?: React.ReactNode;
  children: React.ReactNode;
}

export function RoleGuard({
  role,
  action,
  resource,
  section,
  hideWhenDenied = false,
  fallback,
  children,
}: RoleGuardProps) {
  if (can(role, action, resource)) {
    return <>{children}</>;
  }

  if (hideWhenDenied) {
    return null;
  }

  if (fallback !== undefined) {
    return <>{fallback}</>;
  }

  return <AccessDenied role={role} section={section ?? resource} />;
}
