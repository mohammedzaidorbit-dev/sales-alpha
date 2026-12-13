from __future__ import annotations

import math

from fastapi import APIRouter, Depends, Query

from app.core.config import Settings, get_settings
from app.core.security import AuthenticatedUser, mark_route_security, require_permission
from app.db.supabase import SupabaseGateway, get_supabase_gateway
from app.schemas.common import PaginatedResponse
from app.schemas.users import AuditLogOut

router = APIRouter(prefix="/api/v1/audit-logs", tags=["audit"])


@router.get("", response_model=PaginatedResponse[AuditLogOut])
@mark_route_security(permission="audit:view", rate_limit_tier="read")
async def list_audit_logs(
    type: str | None = Query(default=None, max_length=40),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    current_user: AuthenticatedUser = Depends(
        require_permission("audit:view", rate_limit_tier="read")
    ),
    settings: Settings = Depends(get_settings),
    db: SupabaseGateway = Depends(get_supabase_gateway),
) -> PaginatedResponse[AuditLogOut]:
    assert current_user.business_id
    capped_size = min(page_size, settings.MAX_PAGE_SIZE)
    res = await db.query_audit_logs(
        business_id=current_user.business_id,
        event_type=type,
        page=page,
        page_size=capped_size,
    )
    total = int(res.get("total", 0))
    total_pages = max(math.ceil(total / capped_size), 1) if total > 0 else 1
    items = [AuditLogOut(**row) for row in res.get("items", [])]
    return PaginatedResponse[AuditLogOut](
        items=items,
        total=total,
        page=page,
        page_size=capped_size,
        total_pages=total_pages,
    )
