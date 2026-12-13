from __future__ import annotations

from fastapi import HTTPException, status

from app.core.logging import mask_email
from app.core.rate_limiter import AuthRateLimiter
from app.core.security import AuthenticatedUser
from app.db.supabase import SupabaseGateway, SupabaseGatewayError
from app.schemas.users import (
    InviteUserRequest,
    OwnerResetPasswordRequest,
    TeamUserOut,
    UpdateUserRoleRequest,
    UpdateUserStatusRequest,
)


async def list_workspace_users(
    *, current_user: AuthenticatedUser, db: SupabaseGateway
) -> list[TeamUserOut]:
    assert current_user.business_id
    rows = await db.list_team_users(current_user.business_id)
    return [TeamUserOut(**r) for r in rows]


async def invite_workspace_user(
    *,
    payload: InviteUserRequest,
    current_user: AuthenticatedUser,
    db: SupabaseGateway,
) -> TeamUserOut:
    assert current_user.business_id
    try:
        created = await db.invite_team_user(
            business_id=current_user.business_id,
            email=payload.email,
            full_name=payload.full_name,
            role=payload.role,
            phone=payload.phone,
        )
    except SupabaseGatewayError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc

    await db.insert_audit_log(
        business_id=current_user.business_id,
        actor_id=current_user.id,
        actor_role=current_user.role,
        action="user_invited",
        entity_type="auth",
        entity_id=str(created.get("id") or ""),
        metadata={
            "email": mask_email(payload.email),
            "assigned_role": payload.role,
        },
    )
    return TeamUserOut(**created)


async def change_workspace_user_role(
    *,
    target_user_id: str,
    payload: UpdateUserRoleRequest,
    current_user: AuthenticatedUser,
    db: SupabaseGateway,
) -> TeamUserOut:
    assert current_user.business_id
    if target_user_id == current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You cannot change your own role.",
        )

    team = await db.list_team_users(current_user.business_id)
    target = next((u for u in team if u["id"] == target_user_id), None)
    if not target:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Workspace member not found.",
        )

    if target["role"] == "owner" and payload.role != "owner":
        active_owners = [u for u in team if u["role"] == "owner" and u.get("is_active", True)]
        if len(active_owners) <= 1:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Cannot demote the last active business owner.",
            )

    updated = await db.update_user_role(
        business_id=current_user.business_id,
        target_user_id=target_user_id,
        new_role=payload.role,
    )
    if not updated:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Workspace member not found.",
        )

    await db.insert_audit_log(
        business_id=current_user.business_id,
        actor_id=current_user.id,
        actor_role=current_user.role,
        action="user_role_changed",
        entity_type="auth",
        entity_id=target_user_id,
        metadata={
            "previous_role": target["role"],
            "new_role": payload.role,
        },
    )
    return TeamUserOut(**updated)


async def change_workspace_user_status(
    *,
    target_user_id: str,
    payload: UpdateUserStatusRequest,
    current_user: AuthenticatedUser,
    db: SupabaseGateway,
) -> TeamUserOut:
    assert current_user.business_id
    if target_user_id == current_user.id and not payload.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You cannot deactivate your own account.",
        )

    team = await db.list_team_users(current_user.business_id)
    target = next((u for u in team if u["id"] == target_user_id), None)
    if not target:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Workspace member not found.",
        )

    if target["role"] == "owner" and not payload.is_active:
        active_owners = [u for u in team if u["role"] == "owner" and u.get("is_active", True)]
        if len(active_owners) <= 1:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Cannot deactivate the last active business owner.",
            )

    updated = await db.update_user_status(
        business_id=current_user.business_id,
        target_user_id=target_user_id,
        is_active=payload.is_active,
    )
    if not updated:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Workspace member not found.",
        )

    await db.insert_audit_log(
        business_id=current_user.business_id,
        actor_id=current_user.id,
        actor_role=current_user.role,
        action="user_status_changed",
        entity_type="auth",
        entity_id=target_user_id,
        metadata={"is_active": payload.is_active},
    )
    return TeamUserOut(**updated)


async def owner_reset_member_password(
    *,
    target_user_id: str,
    payload: OwnerResetPasswordRequest,
    current_user: AuthenticatedUser,
    limiter: AuthRateLimiter,
    db: SupabaseGateway,
) -> dict[str, str]:
    assert current_user.business_id
    cap = limiter.check_tier_limit("auth_owner_reset", current_user.id)
    if not cap.allowed:
        raise HTTPException(
            status_code=429,
            detail={
                "message": "Too many staff password resets.",
                "retry_after_seconds": cap.retry_after_seconds,
            },
            headers={"Retry-After": str(cap.retry_after_seconds)},
        )

    team = await db.list_team_users(current_user.business_id)
    target = next((u for u in team if u["id"] == target_user_id), None)
    if not target:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Workspace member not found.",
        )

    res = await db.admin_set_user_password(
        target_user_id=target_user_id, new_password=payload.new_password
    )
    target_email = str(res.get("email") or "").strip().lower()
    if target_email:
        limiter.unlock_account_or_ip(email=target_email)

    await db.insert_audit_log(
        business_id=current_user.business_id,
        actor_id=current_user.id,
        actor_role=current_user.role,
        action="owner_reset_member_password",
        entity_type="auth",
        entity_id=target_user_id,
        metadata={"email": mask_email(target_email)},
    )
    return {"message": "Member password updated."}
