from __future__ import annotations

import time
from typing import Any

from fastapi import HTTPException, Request, status

from app.core.config import Settings
from app.core.logging import mask_email
from app.core.permissions import UserRole, get_landing_path, list_role_permissions
from app.core.rate_limiter import AuthRateLimiter, extract_client_ip
from app.core.security import (
    AuthenticatedUser,
    CaptchaVerifier,
    OwnerSecurityNotifier,
    async_sleep,
    enforce_min_auth_duration,
    issue_trusted_device_token,
    run_dummy_password_check,
    verify_supabase_jwt,
    verify_trusted_device_token,
)
from app.db.supabase import SupabaseGateway, SupabaseGatewayError
from app.schemas.auth import (
    BusinessSummary,
    ChangePasswordRequest,
    ForgotPasswordRequest,
    GenericMessageResponse,
    LoginRequest,
    LoginSuccessResponse,
    MeResponse,
    MeUserOut,
    OnboardingRequest,
    OnboardingResponse,
    RefreshRequest,
    RefreshResponse,
    ResetPasswordRequest,
)

GENERIC_AUTH_ERROR = "Email or password is incorrect."
GENERIC_FORGOT_MESSAGE = (
    "If an account exists for this email, password reset instructions have been sent."
)


async def _rate_limited_error(
    *,
    retry_after: int,
    headers: dict[str, str] | None,
    start_ts: float,
    settings: Settings,
) -> HTTPException:
    await enforce_min_auth_duration(start_ts, settings)
    merged_headers = dict(headers or {})
    merged_headers.setdefault("Retry-After", str(max(retry_after, 1)))
    return HTTPException(
        status_code=status.HTTP_429_TOO_MANY_REQUESTS,
        detail={
            "message": f"Too many attempts. Please wait {max(retry_after, 1)} seconds before trying again.",
            "retry_after_seconds": max(retry_after, 1),
        },
        headers=merged_headers,
    )


async def perform_login(
    *,
    payload: LoginRequest,
    request: Request,
    settings: Settings,
    limiter: AuthRateLimiter,
    db: SupabaseGateway,
    notifier: OwnerSecurityNotifier,
    captcha_verifier: CaptchaVerifier,
) -> tuple[LoginSuccessResponse, dict[str, str]]:
    start_ts = time.monotonic()
    client_ip = extract_client_ip(request, settings.TRUSTED_PROXIES)
    user_agent = request.headers.get("user-agent", "")[:200]
    email = payload.email.strip().lower()

    trusted_cookie = request.cookies.get(settings.DEVICE_COOKIE_NAME)
    has_trusted_cookie = verify_trusted_device_token(
        trusted_cookie, email=email, settings=settings
    )

    precheck = limiter.precheck_login(
        ip=client_ip,
        email=email,
        has_valid_trusted_device_cookie=has_trusted_cookie,
    )
    if not precheck.allowed:
        await db.insert_audit_log(
            business_id=None,
            actor_id=None,
            actor_role=None,
            action="auth_blocked",
            entity_type="auth",
            metadata={
                "email": mask_email(email),
                "ip": client_ip,
                "user_agent": user_agent,
                "reason": precheck.reason,
                "retry_after_seconds": precheck.retry_after_seconds,
            },
        )
        raise await _rate_limited_error(
            retry_after=precheck.retry_after_seconds,
            headers=precheck.headers,
            start_ts=start_ts,
            settings=settings,
        )

    if precheck.captcha_required:
        ok_captcha = await captcha_verifier.verify(
            payload.captcha_token, client_ip, settings
        )
        if not ok_captcha:
            await enforce_min_auth_duration(start_ts, settings)
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Security challenge required before continuing.",
                headers=precheck.headers,
            )

    try:
        auth_data = await db.sign_in_with_password(email, payload.password)
    except SupabaseGatewayError as exc:
        if exc.status_code == 401:
            run_dummy_password_check(payload.password)
            fail_stats = limiter.record_failure(client_ip, email)

            await db.insert_audit_log(
                business_id=None,
                actor_id=None,
                actor_role=None,
                action="auth_login_failed",
                entity_type="auth",
                metadata={
                    "email": mask_email(email),
                    "ip": client_ip,
                    "user_agent": user_agent,
                    "ip_failures": fail_stats["ip_failures"],
                    "account_failures": fail_stats["account_failures"],
                    "pair_failures": fail_stats["pair_failures"],
                },
            )

            if (
                fail_stats["ip_locked"]
                or fail_stats["pair_locked"]
                or fail_stats["account_locked"]
            ):
                await db.insert_audit_log(
                    business_id=None,
                    actor_id=None,
                    actor_role=None,
                    action="auth_lockout",
                    entity_type="auth",
                    metadata={
                        "email": mask_email(email),
                        "ip": client_ip,
                        "user_agent": user_agent,
                        "lock_duration_seconds": fail_stats["lock_duration"],
                    },
                )

            acct_fails = int(fail_stats["account_failures"])  # type: ignore[arg-type]
            if fail_stats["account_locked"] or acct_fails >= settings.AUTH_MAX_FAILS_ACCOUNT:
                prof = await db.get_profile_by_email(email)
                if prof and prof.get("role") == "owner":
                    lock_until = float(fail_stats["account_lock_until"])  # type: ignore[arg-type]
                    if limiter.store.mark_owner_notified(email, lock_until):
                        await notifier.notify_owner_lockout(
                            email=email,
                            ip=client_ip,
                            lock_duration_seconds=int(fail_stats["lock_duration"]),  # type: ignore[arg-type]
                        )

            delay_sec = limiter.progressive_delay_seconds(precheck.prior_failures)
            if delay_sec > 0:
                await async_sleep(delay_sec)
            await enforce_min_auth_duration(start_ts, settings)

            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail=GENERIC_AUTH_ERROR,
                headers=precheck.headers,
            ) from exc

        await enforce_min_auth_duration(start_ts, settings)
        raise HTTPException(
            status_code=exc.status_code,
            detail=exc.message,
        ) from exc

    user_id = str(auth_data["user_id"])
    workspace = await db.get_user_workspace_context(user_id)
    if not workspace or not workspace.get("is_active", True):
        await db.insert_audit_log(
            business_id=workspace.get("business_id") if workspace else None,
            actor_id=user_id,
            actor_role=workspace.get("role") if workspace else None,
            action="auth_inactive_blocked",
            entity_type="auth",
            metadata={"email": mask_email(email), "ip": client_ip, "user_agent": user_agent},
        )
        await enforce_min_auth_duration(start_ts, settings)
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Account is deactivated or profile not found.",
        )

    role_val = workspace.get("role")
    if role_val not in ("owner", "manager", "cashier"):
        await enforce_min_auth_duration(start_ts, settings)
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Invalid account role.",
        )
    role: UserRole = role_val

    acct_lock_rem = limiter.is_account_locked(email)
    if acct_lock_rem > 0 and not (role == "owner" and precheck.is_trusted_owner_context):
        raise await _rate_limited_error(
            retry_after=acct_lock_rem,
            headers=precheck.headers,
            start_ts=start_ts,
            settings=settings,
        )

    limiter.record_success(ip=client_ip, email=email, role=role)
    trusted_token = (
        issue_trusted_device_token(
            user_id=user_id, email=email, ip=client_ip, settings=settings
        )
        if role == "owner"
        else ""
    )

    business_summary = (
        BusinessSummary(
            id=str(workspace["business_id"]),
            name=str(workspace.get("business_name") or "AlphaStock"),
            currency=str(workspace.get("currency") or "INR"),
        )
        if workspace.get("business_id")
        else None
    )

    landing_path = (
        "/admin/onboarding" if not business_summary else get_landing_path(role)
    )

    await db.insert_audit_log(
        business_id=workspace.get("business_id"),
        actor_id=user_id,
        actor_role=role,
        action="auth_login_success",
        entity_type="auth",
        entity_id=user_id,
        metadata={"email": mask_email(email), "ip": client_ip, "user_agent": user_agent},
    )

    await enforce_min_auth_duration(start_ts, settings)

    body = LoginSuccessResponse(
        access_token=str(auth_data["access_token"]),
        refresh_token=str(auth_data["refresh_token"]),
        expires_in=int(auth_data["expires_in"]),
        trusted_device_token=trusted_token,
        user=MeUserOut(
            id=user_id,
            full_name=str(workspace.get("full_name") or ""),
            role=role,
            is_active=True,
        ),
        business=business_summary,
        permissions=list_role_permissions(role),
        landing_path=landing_path,
    )
    return body, dict(precheck.headers or {})


async def perform_refresh(
    *,
    payload: RefreshRequest,
    request: Request,
    settings: Settings,
    limiter: AuthRateLimiter,
    db: SupabaseGateway,
) -> tuple[RefreshResponse, dict[str, str]]:
    client_ip = extract_client_ip(request, settings.TRUSTED_PROXIES)
    cap = limiter.check_tier_limit("auth_refresh", f"ip:{client_ip}")
    if not cap.allowed:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail={
                "message": "Too many session refresh requests.",
                "retry_after_seconds": cap.retry_after_seconds,
            },
            headers={
                "Retry-After": str(cap.retry_after_seconds),
                "X-RateLimit-Limit": str(cap.limit),
                "X-RateLimit-Remaining": "0",
                "X-RateLimit-Reset": str(cap.reset_epoch),
            },
        )

    try:
        refreshed = await db.refresh_session(payload.refresh_token)
    except SupabaseGatewayError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc

    user_id = str(refreshed["user_id"])
    user_cap = limiter.check_tier_limit("auth_refresh", user_id)
    if not user_cap.allowed:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail={
                "message": "Too many session refresh requests.",
                "retry_after_seconds": user_cap.retry_after_seconds,
            },
            headers={"Retry-After": str(user_cap.retry_after_seconds)},
        )

    workspace = await db.get_user_workspace_context(user_id)
    if not workspace or not workspace.get("is_active", True):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Account is deactivated or profile not found.",
        )

    role: UserRole = workspace["role"]
    business_summary = (
        BusinessSummary(
            id=str(workspace["business_id"]),
            name=str(workspace.get("business_name") or "AlphaStock"),
            currency=str(workspace.get("currency") or "INR"),
        )
        if workspace.get("business_id")
        else None
    )
    landing_path = (
        "/admin/onboarding" if not business_summary else get_landing_path(role)
    )

    body = RefreshResponse(
        access_token=str(refreshed["access_token"]),
        refresh_token=str(refreshed["refresh_token"]),
        expires_in=int(refreshed["expires_in"]),
        user=MeUserOut(
            id=user_id,
            full_name=str(workspace.get("full_name") or ""),
            role=role,
            is_active=True,
        ),
        business=business_summary,
        permissions=list_role_permissions(role),
        landing_path=landing_path,
    )
    return body, {
        "X-RateLimit-Limit": str(user_cap.limit),
        "X-RateLimit-Remaining": str(user_cap.remaining),
        "X-RateLimit-Reset": str(user_cap.reset_epoch),
    }


async def perform_forgot_password(
    *,
    payload: ForgotPasswordRequest,
    request: Request,
    settings: Settings,
    limiter: AuthRateLimiter,
    db: SupabaseGateway,
) -> tuple[GenericMessageResponse, dict[str, str]]:
    start_ts = time.monotonic()
    client_ip = extract_client_ip(request, settings.TRUSTED_PROXIES)
    email = payload.email.strip().lower()

    ip_dec = limiter.check_tier_limit("auth_forgot_ip", client_ip)
    if not ip_dec.allowed:
        raise await _rate_limited_error(
            retry_after=ip_dec.retry_after_seconds,
            headers={
                "Retry-After": str(ip_dec.retry_after_seconds),
                "X-RateLimit-Limit": str(ip_dec.limit),
                "X-RateLimit-Remaining": "0",
                "X-RateLimit-Reset": str(ip_dec.reset_epoch),
            },
            start_ts=start_ts,
            settings=settings,
        )

    email_dec = limiter.check_tier_limit("auth_forgot_email", email)
    if not email_dec.allowed:
        raise await _rate_limited_error(
            retry_after=email_dec.retry_after_seconds,
            headers={
                "Retry-After": str(email_dec.retry_after_seconds),
                "X-RateLimit-Limit": str(email_dec.limit),
                "X-RateLimit-Remaining": "0",
                "X-RateLimit-Reset": str(email_dec.reset_epoch),
            },
            start_ts=start_ts,
            settings=settings,
        )

    try:
        redirect_to = "http://localhost:3000/auth/callback?next=/admin/reset-password"
        await db.request_password_reset(email, redirect_to=redirect_to)
    except Exception:
        # Never disclose whether account lookup failed or email exists
        pass

    await db.insert_audit_log(
        business_id=None,
        actor_id=None,
        actor_role=None,
        action="auth_forgot_password_requested",
        entity_type="auth",
        metadata={
            "email": mask_email(email),
            "ip": client_ip,
            "user_agent": request.headers.get("user-agent", "")[:200],
        },
    )

    await enforce_min_auth_duration(start_ts, settings)
    return GenericMessageResponse(message=GENERIC_FORGOT_MESSAGE), {
        "X-RateLimit-Limit": str(email_dec.limit),
        "X-RateLimit-Remaining": str(email_dec.remaining),
        "X-RateLimit-Reset": str(email_dec.reset_epoch),
    }


async def perform_reset_password(
    *,
    payload: ResetPasswordRequest,
    request: Request,
    settings: Settings,
    limiter: AuthRateLimiter,
    db: SupabaseGateway,
) -> GenericMessageResponse:
    client_ip = extract_client_ip(request, settings.TRUSTED_PROXIES)
    claims = await verify_supabase_jwt(payload.access_token, settings)
    email = str(claims.get("email") or "").strip().lower()
    user_id = str(claims["sub"])

    try:
        updated = await db.update_password_with_token(
            payload.access_token, payload.new_password
        )
    except SupabaseGatewayError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc

    resolved_email = str(updated.get("email") or email).strip().lower()
    if resolved_email:
        limiter.unlock_account_or_ip(email=resolved_email, ip=client_ip)

    await db.insert_audit_log(
        business_id=None,
        actor_id=user_id,
        actor_role=None,
        action="auth_password_reset_unlocked",
        entity_type="auth",
        entity_id=user_id,
        metadata={
            "email": mask_email(resolved_email),
            "ip": client_ip,
            "user_agent": request.headers.get("user-agent", "")[:200],
        },
    )
    return GenericMessageResponse(message="Password updated successfully.")


async def perform_change_password(
    *,
    payload: ChangePasswordRequest,
    request: Request,
    current_user: AuthenticatedUser,
    settings: Settings,
    limiter: AuthRateLimiter,
    db: SupabaseGateway,
) -> GenericMessageResponse:
    client_ip = extract_client_ip(request, settings.TRUSTED_PROXIES)
    cap = limiter.check_tier_limit("auth_change_pw", current_user.id)
    if not cap.allowed:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail={
                "message": "Too many password change attempts.",
                "retry_after_seconds": cap.retry_after_seconds,
            },
            headers={"Retry-After": str(cap.retry_after_seconds)},
        )

    pre = limiter.precheck_login(ip=client_ip, email=current_user.email)
    if not pre.allowed:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail={
                "message": "Account temporarily locked due to failed attempts.",
                "retry_after_seconds": pre.retry_after_seconds,
            },
            headers={"Retry-After": str(pre.retry_after_seconds)},
        )

    try:
        verified = await db.sign_in_with_password(
            current_user.email, payload.current_password
        )
    except SupabaseGatewayError as exc:
        if exc.status_code == 401:
            limiter.record_failure(client_ip, current_user.email)
            await db.insert_audit_log(
                business_id=current_user.business_id,
                actor_id=current_user.id,
                actor_role=current_user.role,
                action="auth_change_password_failed",
                entity_type="auth",
                entity_id=current_user.id,
                metadata={
                    "email": mask_email(current_user.email),
                    "ip": client_ip,
                },
            )
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Current password is incorrect.",
            ) from exc
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc

    await db.update_password_with_token(
        str(verified["access_token"]), payload.new_password
    )
    limiter.record_success(ip=client_ip, email=current_user.email, role=current_user.role)
    await db.insert_audit_log(
        business_id=current_user.business_id,
        actor_id=current_user.id,
        actor_role=current_user.role,
        action="auth_password_changed",
        entity_type="auth",
        entity_id=current_user.id,
        metadata={"email": mask_email(current_user.email), "ip": client_ip},
    )
    return GenericMessageResponse(message="Password changed successfully.")


async def perform_onboarding(
    *,
    payload: OnboardingRequest,
    current_user: AuthenticatedUser,
    db: SupabaseGateway,
) -> OnboardingResponse:
    if current_user.business_id:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Workspace already initialized for this user.",
        )

    created = await db.complete_onboarding(
        user_id=current_user.id,
        business_name=payload.business_name,
        owner_name=payload.owner_name,
        phone=payload.phone,
        email=current_user.email or None,
        currency=payload.currency,
    )
    await db.insert_audit_log(
        business_id=str(created["business_id"]),
        actor_id=current_user.id,
        actor_role="owner",
        action="auth_onboarding_completed",
        entity_type="auth",
        entity_id=str(created["business_id"]),
        metadata={"business_name": str(created["business_name"])},
    )
    return OnboardingResponse(
        business_id=str(created["business_id"]),
        business_name=str(created["business_name"]),
        role="owner",
        landing_path=get_landing_path("owner"),
    )


def build_me_response(user: AuthenticatedUser) -> MeResponse:
    return MeResponse(
        user=MeUserOut(
            id=user.id,
            full_name=user.full_name,
            role=user.role,
            is_active=user.is_active,
        ),
        business=(
            BusinessSummary(
                id=user.business_id,
                name=user.business_name or "AlphaStock",
                currency=user.currency,
            )
            if user.business_id
            else None
        ),
        permissions=user.permissions,
        landing_path="/admin/onboarding"
        if not user.business_id
        else get_landing_path(user.role),
    )
