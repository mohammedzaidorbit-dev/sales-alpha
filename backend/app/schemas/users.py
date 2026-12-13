from __future__ import annotations

from datetime import datetime
from typing import Any

from pydantic import EmailStr, Field

from app.core.permissions import UserRole
from app.schemas.common import OutputSchema, StrictSchema


class TeamUserOut(OutputSchema):
    id: str
    business_id: str
    full_name: str
    phone: str | None = None
    role: UserRole
    is_active: bool
    created_at: datetime | str | None = None


class InviteUserRequest(StrictSchema):
    email: EmailStr
    full_name: str = Field(min_length=2, max_length=120)
    role: UserRole
    phone: str | None = Field(default=None, max_length=30)


class UpdateUserRoleRequest(StrictSchema):
    role: UserRole


class UpdateUserStatusRequest(StrictSchema):
    is_active: bool


class OwnerResetPasswordRequest(StrictSchema):
    new_password: str = Field(min_length=12, max_length=256)


class AuditLogOut(OutputSchema):
    id: str | None = None
    business_id: str | None = None
    actor_id: str | None = None
    actor_role: str | None = None
    action: str
    entity_type: str
    entity_id: str | None = None
    metadata: dict[str, Any] = Field(default_factory=dict)
    created_at: str | None = None
