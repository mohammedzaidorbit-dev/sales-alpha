from __future__ import annotations

from typing import Literal

UserRole = Literal["owner", "manager", "cashier"]

# Exact parity with frontend src/lib/auth/permissions.ts
ROLE_PERMISSIONS: dict[UserRole, dict[str, set[str]]] = {
    "owner": {
        "dashboard": {"view", "manage"},
        "products": {"view", "create", "update", "delete", "manage", "view_cost_price"},
        "categories": {"view", "create", "update", "delete", "manage"},
        "inventory": {"view", "create", "update", "delete", "manage"},
        "purchases": {"view", "create", "update", "delete", "manage"},
        "pos": {"view", "create", "manage"},
        "sales": {"view", "create", "update", "delete", "manage", "cancel", "return"},
        "customers": {"view", "create", "update", "delete", "manage"},
        "suppliers": {"view", "create", "update", "delete", "manage"},
        "reports": {"view", "manage"},
        "notifications": {"view", "update", "manage"},
        "settings": {"view", "update", "manage"},
        "business": {"view", "update", "delete", "manage"},
        "users": {"view", "create", "update", "delete", "manage"},
        "audit": {"view", "manage"},
    },
    "manager": {
        "dashboard": {"view"},
        "products": {"view", "create", "update", "delete", "view_cost_price"},
        "categories": {"view", "create", "update", "delete"},
        "inventory": {"view", "create", "update"},
        "purchases": {"view", "create", "update"},
        "pos": {"view", "create"},
        "sales": {"view", "create", "update", "cancel", "return"},
        "customers": {"view", "create", "update", "delete"},
        "suppliers": {"view", "create", "update", "delete"},
        "reports": {"view"},
        "notifications": {"view", "update"},
        "settings": set(),
        "business": {"view"},
        "users": set(),
        "audit": set(),
    },
    "cashier": {
        "dashboard": {"view"},
        "products": {"view"},
        "categories": {"view"},
        "inventory": set(),
        "purchases": set(),
        "pos": {"view", "create"},
        "sales": {"view", "create"},
        "customers": {"view"},
        "suppliers": set(),
        "reports": set(),
        "notifications": {"view"},
        "settings": set(),
        "business": {"view"},
        "users": set(),
        "audit": set(),
    },
}

ROLE_LANDING_PATHS: dict[UserRole, str] = {
    "owner": "/admin/dashboard",
    "manager": "/admin/dashboard",
    "cashier": "/admin/pos",
}


def get_landing_path(role: UserRole) -> str:
    return ROLE_LANDING_PATHS.get(role, "/admin/login")


def has_permission(role: UserRole | None, permission: str) -> bool:
    if not role or role not in ROLE_PERMISSIONS:
        return False
    if ":" not in permission:
        return False
    resource, action = permission.split(":", 1)
    allowed = ROLE_PERMISSIONS[role].get(resource)
    if not allowed:
        return False
    return action in allowed or "manage" in allowed


def list_role_permissions(role: UserRole) -> list[str]:
    matrix = ROLE_PERMISSIONS.get(role, {})
    perms: list[str] = []
    for resource, actions in sorted(matrix.items()):
        for action in sorted(actions):
            perms.append(f"{resource}:{action}")
    return perms
