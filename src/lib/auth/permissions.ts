import { ADMIN_BASE, adminPath } from "@/lib/constants";
import type { UserRole } from "@/types/database";

export type PermissionAction = "view" | "create" | "update" | "delete" | "manage";

export type Resource =
  | "dashboard"
  | "products"
  | "categories"
  | "inventory"
  | "purchases"
  | "pos"
  | "sales"
  | "customers"
  | "suppliers"
  | "reports"
  | "notifications"
  | "settings"
  | "business"
  | "users";

type RoleMatrix = Record<UserRole, Partial<Record<Resource, PermissionAction[]>>>;

export const ROLE_PERMISSIONS: RoleMatrix = {
  owner: {
    dashboard: ["view", "manage"],
    products: ["view", "create", "update", "delete", "manage"],
    categories: ["view", "create", "update", "delete", "manage"],
    inventory: ["view", "create", "update", "delete", "manage"],
    purchases: ["view", "create", "update", "delete", "manage"],
    pos: ["view", "create", "manage"],
    sales: ["view", "create", "update", "delete", "manage"],
    customers: ["view", "create", "update", "delete", "manage"],
    suppliers: ["view", "create", "update", "delete", "manage"],
    reports: ["view", "manage"],
    notifications: ["view", "update", "manage"],
    settings: ["view", "update", "manage"],
    business: ["view", "update", "delete", "manage"],
    users: ["view", "create", "update", "delete", "manage"],
  },
  manager: {
    dashboard: ["view"],
    products: ["view", "create", "update", "delete"],
    categories: ["view", "create", "update", "delete"],
    inventory: ["view", "create", "update"],
    purchases: ["view", "create", "update"],
    pos: ["view", "create"],
    sales: ["view", "create", "update"],
    customers: ["view", "create", "update", "delete"],
    suppliers: ["view", "create", "update", "delete"],
    reports: ["view"],
    notifications: ["view", "update"],
    settings: [],
    business: ["view"],
    users: [],
  },
  cashier: {
    dashboard: ["view"],
    products: ["view"],
    categories: ["view"],
    inventory: [],
    purchases: [],
    pos: ["view", "create"],
    sales: ["view", "create"],
    customers: ["view"],
    suppliers: [],
    reports: [],
    notifications: ["view"],
    settings: [],
    business: ["view"],
    users: [],
  },
};

export function can(
  role: UserRole | null | undefined,
  action: PermissionAction,
  resource: Resource
): boolean {
  if (!role) return false;
  const allowedActions = ROLE_PERMISSIONS[role]?.[resource];
  if (!allowedActions) return false;
  return allowedActions.includes(action) || allowedActions.includes("manage");
}

export const ROUTE_PERMISSIONS: Array<{
  prefix: string;
  action: PermissionAction;
  resource: Resource;
}> = [
  { prefix: adminPath("/dashboard"), action: "view", resource: "dashboard" },
  { prefix: adminPath("/products"), action: "view", resource: "products" },
  { prefix: adminPath("/categories"), action: "view", resource: "categories" },
  { prefix: adminPath("/inventory"), action: "view", resource: "inventory" },
  { prefix: adminPath("/purchases"), action: "view", resource: "purchases" },
  { prefix: adminPath("/pos"), action: "view", resource: "pos" },
  { prefix: adminPath("/sales"), action: "view", resource: "sales" },
  { prefix: adminPath("/customers"), action: "view", resource: "customers" },
  { prefix: adminPath("/suppliers"), action: "view", resource: "suppliers" },
  { prefix: adminPath("/reports"), action: "view", resource: "reports" },
  { prefix: adminPath("/notifications"), action: "view", resource: "notifications" },
  { prefix: adminPath("/settings"), action: "view", resource: "settings" },
];

const ALWAYS_ALLOWED_ADMIN_PATHS = new Set<string>([
  adminPath("/access-denied"),
]);

export function canAccessRoute(
  role: UserRole | null | undefined,
  pathname: string
): boolean {
  if (pathname === ADMIN_BASE || pathname.startsWith(`${ADMIN_BASE}/`)) {
    if (!role) return false;
    if (ALWAYS_ALLOWED_ADMIN_PATHS.has(pathname)) {
      return true;
    }
    const match = ROUTE_PERMISSIONS.find(
      (entry) =>
        pathname === entry.prefix || pathname.startsWith(`${entry.prefix}/`)
    );
    // Deny unmapped /admin routes by default so permissions fail closed.
    if (!match) return false;
    return can(role, match.action, match.resource);
  }
  return true;
}

export const ROLE_LABELS: Record<UserRole, string> = {
  owner: "Owner",
  manager: "Manager",
  cashier: "Cashier",
};

export function getRoleLandingPath(role: UserRole | null | undefined): string {
  if (role === "cashier") return adminPath("/pos");
  if (role === "owner" || role === "manager") return adminPath("/dashboard");
  return adminPath("/login");
}
