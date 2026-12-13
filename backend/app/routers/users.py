from __future__ import annotations

from fastapi import APIRouter, Depends, status

from app.core.rate_limiter import AuthRateLimiter
from app.core.security import (
    AuthenticatedUser,
    get_auth_limiter,
    mark_route_security,
    require_permission,
)
from app.db.supabase import SupabaseGateway, get_supabase_gateway
from app.schemas.auth import GenericMessageResponse
from app.schemas.users import (
    InviteUserRequest,
    OwnerResetPasswordRequest,
    TeamUserOut,
    UpdateUserRoleRequest,
    UpdateUserStatusRequest,
)
from app.services.users_service import (
    change_workspace_user_role,
    change_workspace_user_status,
    invite_workspace_user,
    list_workspace_users,
    owner_reset_member_password,
)

router = APIRouter(prefix="/api/v1/users", tags=["users"])


@router.get("", response_model=list[TeamUserOut])
@mark_route_security(permission="users:view", rate_limit_tier="read")
async def list_users(
    current_user: AuthenticatedUser = Depends(
        require_permission("users:view", rate_limit_tier="read")
    ),
    db: SupabaseGateway = Depends(get_supabase_gateway),
) -> list[TeamUserOut]:
    return await list_workspace_users(current_user=current_user, db=db)


@router.post("/invite", response_model=TeamUserOut, status_code=status.HTTP_201_CREATED)
@mark_route_security(permission="users:create", rate_limit_tier="write")
async def invite_user(
    payload: InviteUserRequest,
    current_user: AuthenticatedUser = Depends(
        require_permission("users:create", rate_limit_tier="write")
    ),
    db: SupabaseGateway = Depends(get_supabase_gateway),
) -> TeamUserOut:
    return await invite_workspace_user(payload=payload, current_user=current_user, db=db)


@router.patch("/{user_id}/role", response_model=TeamUserOut)
@mark_route_security(permission="users:update", rate_limit_tier="write")
async def update_user_role(
    user_id: str,
    payload: UpdateUserRoleRequest,
    current_user: AuthenticatedUser = Depends(
        require_permission("users:update", rate_limit_tier="write")
    ),
    db: SupabaseGateway = Depends(get_supabase_gateway),
) -> TeamUserOut:
    return await change_workspace_user_role(
        target_user_id=user_id, payload=payload, current_user=current_user, db=db
    )


@router.patch("/{user_id}/status", response_model=TeamUserOut)
@mark_route_security(permission="users:update", rate_limit_tier="write")
async def update_user_status(
    user_id: str,
    payload: UpdateUserStatusRequest,
    current_user: AuthenticatedUser = Depends(
        require_permission("users:update", rate_limit_tier="write")
    ),
    db: SupabaseGateway = Depends(get_supabase_gateway),
) -> TeamUserOut:
    return await change_workspace_user_status(
        target_user_id=user_id, payload=payload, current_user=current_user, db=db
    )


@router.post("/{user_id}/reset-password", response_model=GenericMessageResponse)
@mark_route_security(permission="users:update", rate_limit_tier="auth_owner_reset")
async def reset_member_password(
    user_id: str,
    payload: OwnerResetPasswordRequest,
    current_user: AuthenticatedUser = Depends(
        require_permission("users:update", rate_limit_tier="auth_owner_reset")
    ),
    limiter: AuthRateLimiter = Depends(get_auth_limiter),
    db: SupabaseGateway = Depends(get_supabase_gateway),
) -> GenericMessageResponse:
    res = await owner_reset_member_password(
        target_user_id=user_id,
        payload=payload,
        current_user=current_user,
        limiter=limiter,
        db=db,
    )
    return GenericMessageResponse(message=res["message"])
