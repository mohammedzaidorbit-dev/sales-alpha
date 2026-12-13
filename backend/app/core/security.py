from __future__ import annotations

import asyncio
import base64
import hashlib
import hmac
import json
import secrets
import time
from dataclasses import dataclass
from typing import Any, Callable

import httpx
import jwt
from fastapi import Depends, HTTPException, Request, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jwt import PyJWK

from app.core.config import Settings, get_settings
from app.core.logging import api_logger, mask_email
from app.core.permissions import UserRole, has_permission, list_role_permissions
from app.core.rate_limiter import (
    AuthRateLimiter,
    RateLimitStore,
    create_rate_limit_store,
    extract_client_ip,
)
from app.db.supabase import SupabaseGateway, get_supabase_gateway

_bearer_scheme = HTTPBearer(auto_error=False)

# Static random salt generated per-process for constant-time dummy hash verification
_DUMMY_SALT = secrets.token_bytes(16)


@dataclass
class AuthenticatedUser:
    id: str
    email: str
    full_name: str
    role: UserRole
    business_id: str | None
    business_name: str | None
    currency: str
    is_active: bool
    permissions: list[str]


class JwksCache:
    """In-memory JWKS key cache keyed by kid with TTL expiry."""

    def __init__(self, ttl_seconds: int = 300) -> None:
        self._ttl_seconds = ttl_seconds
        self._keys: dict[str, PyJWK] = {}
        self._expires_at: float = 0.0

    def get_key(self, kid: str) -> PyJWK | None:
        if time.time() >= self._expires_at:
            return None
        return self._keys.get(kid)

    def set_jwks(self, jwks_payload: dict[str, Any]) -> None:
        parsed: dict[str, PyJWK] = {}
        for item in jwks_payload.get("keys", []):
            kid = item.get("kid")
            if kid:
                parsed[kid] = PyJWK.from_dict(item)
        self._keys = parsed
        self._expires_at = time.time() + self._ttl_seconds


_jwks_cache = JwksCache()
_shared_store: RateLimitStore | None = None
_sleep_fn: Callable[[float], Any] = asyncio.sleep


def get_rate_limit_store(settings: Settings = Depends(get_settings)) -> RateLimitStore:
    global _shared_store
    if _shared_store is None:
        _shared_store = create_rate_limit_store(settings.RATE_LIMIT_STORAGE_URL)
    return _shared_store


def reset_rate_limit_store_for_tests(store: RateLimitStore | None = None) -> None:
    global _shared_store
    _shared_store = store


def get_auth_limiter(
    settings: Settings = Depends(get_settings),
    store: RateLimitStore = Depends(get_rate_limit_store),
) -> AuthRateLimiter:
    return AuthRateLimiter(store=store, settings=settings)


def set_sleep_fn_for_tests(fn: Callable[[float], Any] | None = None) -> None:
    global _sleep_fn
    _sleep_fn = fn or asyncio.sleep


async def async_sleep(seconds: float) -> None:
    if seconds > 0:
        await _sleep_fn(seconds)


def run_dummy_password_check(candidate_password: str) -> None:
    """Constant-work PBKDF2-HMAC verification so unknown emails match real verification timing."""
    hashlib.pbkdf2_hmac(
        "sha256",
        candidate_password.encode("utf-8", errors="ignore"),
        _DUMMY_SALT,
        120_000,
    )


async def enforce_min_auth_duration(
    start_monotonic: float, settings: Settings
) -> None:
    """Enforces 300-500ms floor + tiny random jitter to mask user lookup timing differences."""
    target_ms = settings.AUTH_MIN_RESPONSE_MS + (
        secrets.randbelow(settings.AUTH_RESPONSE_JITTER_MS + 1)
        if settings.AUTH_RESPONSE_JITTER_MS > 0
        else 0
    )
    elapsed_ms = (time.monotonic() - start_monotonic) * 1000.0
    remaining_sec = max((target_ms - elapsed_ms) / 1000.0, 0.0)
    await async_sleep(remaining_sec)


class OwnerSecurityNotifier:
    """Hook notified when an owner account hits 5 failed attempts or locks (stub locally)."""

    async def notify_owner_lockout(
        self, *, email: str, ip: str, lock_duration_seconds: int
    ) -> None:
        api_logger.warning(
            "Owner account security lockout triggered",
            extra={
                "client_ip": ip,
                "meta": {
                    "email": mask_email(email),
                    "lock_duration_seconds": lock_duration_seconds,
                    "hook_mode": "stub",
                },
            },
        )


def get_owner_notifier() -> OwnerSecurityNotifier:
    return OwnerSecurityNotifier()


class CaptchaVerifier:
    """Provider-agnostic CAPTCHA verification hook (disabled by default)."""

    async def verify(self, token: str | None, remote_ip: str, settings: Settings) -> bool:
        if not settings.CAPTCHA_ENABLED:
            return True
        if not token or not token.strip():
            return False
        # When CAPTCHA_PROVIDER / CAPTCHA_SECRET_KEY are wired in production,
        # call provider API cleanly; never accept blank tokens when enabled.
        return len(token.strip()) >= 4


def get_captcha_verifier() -> CaptchaVerifier:
    return CaptchaVerifier()


def issue_trusted_device_token(
    *, user_id: str, email: str, ip: str, settings: Settings
) -> str:
    now = int(time.time())
    payload = {
        "uid": user_id,
        "eh": hashlib.sha256(email.strip().lower().encode("utf-8")).hexdigest()[:16],
        "iph": hashlib.sha256(ip.encode("utf-8")).hexdigest()[:16],
        "iat": now,
        "exp": now + settings.DEVICE_COOKIE_TTL_SECONDS,
    }
    raw = json.dumps(payload, separators=(",", ":"), sort_keys=True).encode("utf-8")
    b64 = base64.urlsafe_b64encode(raw).decode("ascii")
    sig = hmac.new(
        settings.DEVICE_COOKIE_SECRET.encode("utf-8"),
        b64.encode("ascii"),
        hashlib.sha256,
    ).hexdigest()
    return f"{b64}.{sig}"


def verify_trusted_device_token(
    token: str | None, *, email: str, settings: Settings
) -> bool:
    if not token or "." not in token:
        return False
    try:
        b64, sig = token.split(".", 1)
        expected_sig = hmac.new(
            settings.DEVICE_COOKIE_SECRET.encode("utf-8"),
            b64.encode("ascii"),
            hashlib.sha256,
        ).hexdigest()
        if not hmac.compare_digest(sig, expected_sig):
            return False
        data = json.loads(base64.urlsafe_b64decode(b64.encode("ascii")))
        if int(data.get("exp", 0)) <= int(time.time()):
            return False
        expected_eh = hashlib.sha256(
            email.strip().lower().encode("utf-8")
        ).hexdigest()[:16]
        return hmac.compare_digest(str(data.get("eh", "")), expected_eh)
    except Exception:
        return False


async def _fetch_jwks_key(kid: str, settings: Settings) -> PyJWK | None:
    cached = _jwks_cache.get_key(kid)
    if cached:
        return cached
    if not settings.supabase_jwks_url:
        return None
    try:
        async with httpx.AsyncClient(timeout=5.0) as client:
            resp = await client.get(settings.supabase_jwks_url)
            resp.raise_for_status()
            _jwks_cache.set_jwks(resp.json())
        return _jwks_cache.get_key(kid)
    except Exception:
        return None


async def verify_supabase_jwt(token: str, settings: Settings) -> dict[str, Any]:
    """Strictly verifies Supabase JWT signature, alg allowlist, iss, aud, and exp."""
    try:
        header = jwt.get_unverified_header(token)
    except jwt.InvalidTokenError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid authentication token.",
        ) from exc

    alg = str(header.get("alg", ""))
    if not alg or alg.lower() == "none" or alg not in settings.ALLOWED_JWT_ALGORITHMS:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid authentication token.",
        )

    decode_kwargs: dict[str, Any] = {
        "algorithms": list(settings.ALLOWED_JWT_ALGORITHMS),
        "audience": settings.SUPABASE_JWT_AUDIENCE,
        # Allow bounded clock skew between local host time and Supabase Auth iat/exp.
        "leeway": 90,
        "options": {"require": ["sub", "exp"]},
    }
    if settings.supabase_issuer:
        decode_kwargs["issuer"] = settings.supabase_issuer

    try:
        if alg == "HS256":
            if not settings.SUPABASE_JWT_SECRET:
                raise HTTPException(
                    status_code=status.HTTP_401_UNAUTHORIZED,
                    detail="Authentication service is not configured.",
                )
            key: Any = settings.SUPABASE_JWT_SECRET
        else:
            kid = str(header.get("kid", ""))
            jwk = await _fetch_jwks_key(kid, settings) if kid else None
            if not jwk:
                raise HTTPException(
                    status_code=status.HTTP_401_UNAUTHORIZED,
                    detail="Invalid authentication token.",
                )
            key = jwk.key

        claims = jwt.decode(token, key, **decode_kwargs)
        return dict(claims)
    except jwt.ExpiredSignatureError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication session expired.",
        ) from exc
    except jwt.InvalidTokenError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid authentication token.",
        ) from exc


async def get_authenticated_claims(
    credentials: HTTPAuthorizationCredentials | None = Depends(_bearer_scheme),
    settings: Settings = Depends(get_settings),
) -> dict[str, Any]:
    if not credentials or credentials.scheme.lower() != "bearer" or not credentials.credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required.",
        )
    return await verify_supabase_jwt(credentials.credentials, settings)


async def get_current_user_allow_unboarded(
    claims: dict[str, Any] = Depends(get_authenticated_claims),
    db: SupabaseGateway = Depends(get_supabase_gateway),
) -> AuthenticatedUser:
    user_id = str(claims["sub"])
    profile_ctx = await db.get_user_workspace_context(user_id)
    if not profile_ctx:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Account profile not found or access revoked.",
        )
    if not profile_ctx.get("is_active", True):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Account is deactivated.",
        )
    role = profile_ctx.get("role")
    if role not in ("owner", "manager", "cashier"):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Invalid account role.",
        )
    typed_role: UserRole = role
    return AuthenticatedUser(
        id=user_id,
        email=str(claims.get("email") or profile_ctx.get("email") or ""),
        full_name=str(profile_ctx.get("full_name") or ""),
        role=typed_role,
        business_id=profile_ctx.get("business_id"),
        business_name=profile_ctx.get("business_name"),
        currency=str(profile_ctx.get("currency") or "INR"),
        is_active=True,
        permissions=list_role_permissions(typed_role),
    )


async def get_current_user(
    user: AuthenticatedUser = Depends(get_current_user_allow_unboarded),
) -> AuthenticatedUser:
    if not user.business_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Business onboarding required.",
        )
    return user


def mark_route_security(
    *,
    permission: str | None = None,
    roles: tuple[UserRole, ...] | None = None,
    public: bool = False,
    rate_limit_tier: str,
) -> Callable[[Any], Any]:
    """Attaches security metadata inspected by deny-by-default & rate-tier tests."""

    def decorator(func: Any) -> Any:
        setattr(func, "_alphastock_permission", permission)
        setattr(func, "_alphastock_roles", roles)
        setattr(func, "_alphastock_public", public)
        setattr(func, "_alphastock_rate_tier", rate_limit_tier)
        return func

    return decorator


def require_permission(
    permission: str, *, rate_limit_tier: str = "read", allow_unboarded: bool = False
) -> Callable[..., Any]:
    user_dep = (
        get_current_user_allow_unboarded if allow_unboarded else get_current_user
    )

    async def dependency(
        request: Request,
        user: AuthenticatedUser = Depends(user_dep),
        limiter: AuthRateLimiter = Depends(get_auth_limiter),
        settings: Settings = Depends(get_settings),
    ) -> AuthenticatedUser:
        request.state.user_id = user.id
        ip = extract_client_ip(request, settings.TRUSTED_PROXIES)
        global_dec = limiter.check_global_ip(ip)
        if not global_dec.allowed:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="Too many requests. Please try again later.",
                headers={
                    "Retry-After": str(global_dec.retry_after_seconds),
                    "X-RateLimit-Limit": str(global_dec.limit),
                    "X-RateLimit-Remaining": "0",
                    "X-RateLimit-Reset": str(global_dec.reset_epoch),
                },
            )

        tier_dec = limiter.check_tier_limit(rate_limit_tier, user.id)
        if not tier_dec.allowed:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="Too many requests. Please try again later.",
                headers={
                    "Retry-After": str(tier_dec.retry_after_seconds),
                    "X-RateLimit-Limit": str(tier_dec.limit),
                    "X-RateLimit-Remaining": "0",
                    "X-RateLimit-Reset": str(tier_dec.reset_epoch),
                },
            )

        if not has_permission(user.role, permission):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You do not have permission to perform this action.",
            )
        return user

    setattr(dependency, "_alphastock_guard_permission", permission)
    setattr(dependency, "_alphastock_guard_tier", rate_limit_tier)
    return dependency


def require_roles(
    *allowed_roles: UserRole, rate_limit_tier: str = "read"
) -> Callable[..., Any]:
    async def dependency(
        request: Request,
        user: AuthenticatedUser = Depends(get_current_user),
        limiter: AuthRateLimiter = Depends(get_auth_limiter),
        settings: Settings = Depends(get_settings),
    ) -> AuthenticatedUser:
        request.state.user_id = user.id
        ip = extract_client_ip(request, settings.TRUSTED_PROXIES)
        global_dec = limiter.check_global_ip(ip)
        if not global_dec.allowed:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="Too many requests. Please try again later.",
                headers={"Retry-After": str(global_dec.retry_after_seconds)},
            )
        tier_dec = limiter.check_tier_limit(rate_limit_tier, user.id)
        if not tier_dec.allowed:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="Too many requests. Please try again later.",
                headers={"Retry-After": str(tier_dec.retry_after_seconds)},
            )
        if user.role not in allowed_roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You do not have permission to perform this action.",
            )
        return user

    setattr(dependency, "_alphastock_guard_roles", allowed_roles)
    setattr(dependency, "_alphastock_guard_tier", rate_limit_tier)
    return dependency
