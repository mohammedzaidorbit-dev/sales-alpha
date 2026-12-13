from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Request, status

from app.core.config import Settings, get_settings
from app.core.rate_limiter import AuthRateLimiter, extract_client_ip
from app.core.security import get_auth_limiter, mark_route_security
from app.schemas.common import HealthResponse

router = APIRouter(tags=["health"])


@router.get("/health", response_model=HealthResponse)
@mark_route_security(public=True, rate_limit_tier="global")
async def health_check(
    request: Request,
    settings: Settings = Depends(get_settings),
    limiter: AuthRateLimiter = Depends(get_auth_limiter),
) -> HealthResponse:
    ip = extract_client_ip(request, settings.TRUSTED_PROXIES)
    dec = limiter.check_global_ip(ip)
    if not dec.allowed:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many requests.",
            headers={"Retry-After": str(dec.retry_after_seconds)},
        )
    return HealthResponse(status="ok")
