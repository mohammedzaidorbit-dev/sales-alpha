from __future__ import annotations

from fastapi import APIRouter, Depends, Request, Response

from app.core.config import Settings, get_settings
from app.core.rate_limiter import AuthRateLimiter
from app.core.security import (
    AuthenticatedUser,
    CaptchaVerifier,
    OwnerSecurityNotifier,
    get_auth_limiter,
    get_captcha_verifier,
    get_owner_notifier,
    mark_route_security,
    require_permission,
)
from app.db.supabase import SupabaseGateway, get_supabase_gateway
from app.schemas.auth import (
    ChangePasswordRequest,
    ForgotPasswordRequest,
    GenericMessageResponse,
    LoginRequest,
    LoginSuccessResponse,
    MeResponse,
    OnboardingRequest,
    OnboardingResponse,
    RefreshRequest,
    RefreshResponse,
    ResetPasswordRequest,
)
from app.services.auth_service import (
    build_me_response,
    perform_change_password,
    perform_forgot_password,
    perform_login,
    perform_onboarding,
    perform_refresh,
    perform_reset_password,
)

router = APIRouter(prefix="/api/v1", tags=["auth"])


@router.get("/me", response_model=MeResponse)
@mark_route_security(permission="dashboard:view", rate_limit_tier="read")
async def get_me(
    current_user: AuthenticatedUser = Depends(
        require_permission("dashboard:view", rate_limit_tier="read", allow_unboarded=True)
    ),
) -> MeResponse:
    return build_me_response(current_user)


@router.post("/auth/login", response_model=LoginSuccessResponse)
@mark_route_security(public=True, rate_limit_tier="auth_login")
async def login(
    payload: LoginRequest,
    request: Request,
    response: Response,
    settings: Settings = Depends(get_settings),
    limiter: AuthRateLimiter = Depends(get_auth_limiter),
    db: SupabaseGateway = Depends(get_supabase_gateway),
    notifier: OwnerSecurityNotifier = Depends(get_owner_notifier),
    captcha_verifier: CaptchaVerifier = Depends(get_captcha_verifier),
) -> LoginSuccessResponse:
    result, headers = await perform_login(
        payload=payload,
        request=request,
        settings=settings,
        limiter=limiter,
        db=db,
        notifier=notifier,
        captcha_verifier=captcha_verifier,
    )
    for k, v in headers.items():
        response.headers[k] = v
    if result.trusted_device_token:
        response.set_cookie(
            key=settings.DEVICE_COOKIE_NAME,
            value=result.trusted_device_token,
            max_age=settings.DEVICE_COOKIE_TTL_SECONDS,
            httponly=True,
            secure=settings.is_production,
            samesite="lax",
            path="/",
        )
    return result


@router.post("/auth/logout", response_model=GenericMessageResponse)
@mark_route_security(public=True, rate_limit_tier="auth_refresh")
async def logout(response: Response, settings: Settings = Depends(get_settings)) -> GenericMessageResponse:
    response.delete_cookie("alphastock_access_token", path="/")
    response.delete_cookie("alphastock_refresh_token", path="/")
    return GenericMessageResponse(message="Signed out.")


@router.post("/auth/refresh", response_model=RefreshResponse)
@mark_route_security(public=True, rate_limit_tier="auth_refresh")
async def refresh_session(
    payload: RefreshRequest,
    request: Request,
    response: Response,
    settings: Settings = Depends(get_settings),
    limiter: AuthRateLimiter = Depends(get_auth_limiter),
    db: SupabaseGateway = Depends(get_supabase_gateway),
) -> RefreshResponse:
    result, headers = await perform_refresh(
        payload=payload,
        request=request,
        settings=settings,
        limiter=limiter,
        db=db,
    )
    for k, v in headers.items():
        response.headers[k] = v
    return result


@router.post("/auth/forgot-password", response_model=GenericMessageResponse)
@mark_route_security(public=True, rate_limit_tier="auth_forgot")
async def forgot_password(
    payload: ForgotPasswordRequest,
    request: Request,
    response: Response,
    settings: Settings = Depends(get_settings),
    limiter: AuthRateLimiter = Depends(get_auth_limiter),
    db: SupabaseGateway = Depends(get_supabase_gateway),
) -> GenericMessageResponse:
    result, headers = await perform_forgot_password(
        payload=payload,
        request=request,
        settings=settings,
        limiter=limiter,
        db=db,
    )
    for k, v in headers.items():
        response.headers[k] = v
    return result


@router.post("/auth/reset-password", response_model=GenericMessageResponse)
@mark_route_security(public=True, rate_limit_tier="auth_reset")
async def reset_password(
    payload: ResetPasswordRequest,
    request: Request,
    settings: Settings = Depends(get_settings),
    limiter: AuthRateLimiter = Depends(get_auth_limiter),
    db: SupabaseGateway = Depends(get_supabase_gateway),
) -> GenericMessageResponse:
    return await perform_reset_password(
        payload=payload,
        request=request,
        settings=settings,
        limiter=limiter,
        db=db,
    )


@router.post("/auth/change-password", response_model=GenericMessageResponse)
@mark_route_security(permission="business:view", rate_limit_tier="auth_change_pw")
async def change_password(
    payload: ChangePasswordRequest,
    request: Request,
    current_user: AuthenticatedUser = Depends(
        require_permission("business:view", rate_limit_tier="auth_change_pw")
    ),
    settings: Settings = Depends(get_settings),
    limiter: AuthRateLimiter = Depends(get_auth_limiter),
    db: SupabaseGateway = Depends(get_supabase_gateway),
) -> GenericMessageResponse:
    return await perform_change_password(
        payload=payload,
        request=request,
        current_user=current_user,
        settings=settings,
        limiter=limiter,
        db=db,
    )


@router.post("/auth/onboarding", response_model=OnboardingResponse)
@mark_route_security(permission="business:update", rate_limit_tier="write")
async def complete_onboarding(
    payload: OnboardingRequest,
    current_user: AuthenticatedUser = Depends(
        require_permission("business:update", rate_limit_tier="write", allow_unboarded=True)
    ),
    db: SupabaseGateway = Depends(get_supabase_gateway),
) -> OnboardingResponse:
    return await perform_onboarding(
        payload=payload,
        current_user=current_user,
        db=db,
    )
