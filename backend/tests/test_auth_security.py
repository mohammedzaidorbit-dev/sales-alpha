from __future__ import annotations

import secrets
from datetime import datetime, timedelta, timezone

import jwt
from fastapi.routing import APIRoute
from fastapi.testclient import TestClient

from app.core.config import Settings
from app.main import create_app
from tests.conftest import make_test_email


def _mint(
    settings: Settings,
    *,
    sub: str,
    email: str = "",
    alg: str = "HS256",
    iss: str | None = None,
    aud: str | None = None,
    exp_offset_sec: int = 3600,
    secret: str | None = None,
) -> str:
    now = datetime.now(timezone.utc)
    payload = {
        "sub": sub,
        "email": email,
        "iss": iss if iss is not None else settings.supabase_issuer,
        "aud": aud if aud is not None else settings.SUPABASE_JWT_AUDIENCE,
        "iat": int(now.timestamp()),
        "exp": int((now + timedelta(seconds=exp_offset_sec)).timestamp()),
    }
    return jwt.encode(payload, secret or settings.SUPABASE_JWT_SECRET, algorithm=alg)


def test_health_endpoint(test_env):
    client = test_env["client"]
    resp = client.get("/health")
    assert resp.status_code == 200
    assert resp.json() == {"status": "ok"}
    assert resp.headers.get("x-content-type-options") == "nosniff"
    assert resp.headers.get("cache-control") == "no-store"


def test_deny_by_default_every_route_has_permission_and_rate_tier(test_env):
    app = test_env["app"]
    unprotected: list[str] = []
    missing_tier: list[str] = []

    for route in app.routes:
        if not isinstance(route, APIRoute):
            continue
        ep = route.endpoint
        has_perm = getattr(ep, "_alphastock_permission", None) is not None
        is_public = getattr(ep, "_alphastock_public", False) is True
        has_tier = getattr(ep, "_alphastock_rate_tier", None) is not None
        if not (has_perm or is_public):
            unprotected.append(route.path)
        if not has_tier:
            missing_tier.append(route.path)

    assert unprotected == [], f"Routes missing permission or explicit public allowlist: {unprotected}"
    assert missing_tier == [], f"Routes missing rate_limit_tier: {missing_tier}"


def test_jwt_verification_variants(test_env):
    client = test_env["client"]
    settings = test_env["settings"]

    # Missing token -> 401
    assert client.get("/api/v1/me").status_code == 401

    # Expired token -> 401
    expired = _mint(settings, sub="usr-owner", exp_offset_sec=-120)
    assert (
        client.get("/api/v1/me", headers={"Authorization": f"Bearer {expired}"}).status_code
        == 401
    )

    # Wrong issuer -> 401
    bad_iss = _mint(settings, sub="usr-owner", iss="https://evil.supabase.co/auth/v1")
    assert (
        client.get("/api/v1/me", headers={"Authorization": f"Bearer {bad_iss}"}).status_code
        == 401
    )

    # Wrong audience -> 401
    bad_aud = _mint(settings, sub="usr-owner", aud="anon")
    assert (
        client.get("/api/v1/me", headers={"Authorization": f"Bearer {bad_aud}"}).status_code
        == 401
    )

    # Tampered signature -> 401
    bad_sig = _mint(settings, sub="usr-owner", secret=secrets.token_urlsafe(32))
    assert (
        client.get("/api/v1/me", headers={"Authorization": f"Bearer {bad_sig}"}).status_code
        == 401
    )

    # alg=none rejected -> 401
    none_tok = jwt.encode(
        {
            "sub": "usr-owner",
            "aud": settings.SUPABASE_JWT_AUDIENCE,
            "iss": settings.supabase_issuer,
            "exp": int(datetime.now(timezone.utc).timestamp()) + 3600,
        },
        "",
        algorithm="none",
    )
    assert (
        client.get("/api/v1/me", headers={"Authorization": f"Bearer {none_tok}"}).status_code
        == 401
    )

    # Valid token -> 200
    good = _mint(settings, sub="usr-owner", email=test_env["owner"]["email"])
    res = client.get("/api/v1/me", headers={"Authorization": f"Bearer {good}"})
    assert res.status_code == 200
    assert res.json()["user"]["role"] == "owner"
    assert res.json()["landing_path"] == "/admin/dashboard"


def test_inactive_missing_and_unboarded_users(test_env):
    client = test_env["client"]
    db = test_env["db"]
    settings = test_env["settings"]

    # User without profile -> 403
    ghost_tok = _mint(settings, sub="usr-does-not-exist")
    assert (
        client.get("/api/v1/me", headers={"Authorization": f"Bearer {ghost_tok}"}).status_code
        == 403
    )

    # Inactive user -> 403
    db.add_user(
        user_id="usr-inactive",
        email=make_test_email("inactive-staff"),
        password=secrets.token_urlsafe(16),
        full_name="Inactive Staff",
        role="cashier",
        is_active=False,
    )
    inactive_tok = _mint(settings, sub="usr-inactive")
    assert (
        client.get("/api/v1/me", headers={"Authorization": f"Bearer {inactive_tok}"}).status_code
        == 403
    )

    # Unboarded user -> allowed on /me (returns /admin/onboarding), denied on workspace routes, allowed on onboarding
    db.add_user(
        user_id="usr-unboarded",
        email=make_test_email("new-owner"),
        password=secrets.token_urlsafe(16),
        full_name="New Owner",
        role="owner",
        business_id=None,
    )
    unb_tok = _mint(settings, sub="usr-unboarded")
    me_res = client.get("/api/v1/me", headers={"Authorization": f"Bearer {unb_tok}"})
    assert me_res.status_code == 200
    assert me_res.json()["landing_path"] == "/admin/onboarding"

    assert (
        client.get("/api/v1/users", headers={"Authorization": f"Bearer {unb_tok}"}).status_code
        == 403
    )

    onb_res = client.post(
        "/api/v1/auth/onboarding",
        headers={"Authorization": f"Bearer {unb_tok}"},
        json={"business_name": "Hubli Spares", "owner_name": "New Owner", "currency": "INR"},
    )
    assert onb_res.status_code == 200
    assert onb_res.json()["role"] == "owner"


def test_role_rbac_and_owner_user_management_protections(test_env):
    client = test_env["client"]
    settings = test_env["settings"]

    owner_tok = _mint(settings, sub="usr-owner", email=test_env["owner"]["email"])
    manager_tok = _mint(settings, sub="usr-manager", email=test_env["manager"]["email"])
    cashier_tok = _mint(settings, sub="usr-cashier", email=test_env["cashier"]["email"])

    # Cashier lands on /admin/pos
    cash_me = client.get("/api/v1/me", headers={"Authorization": f"Bearer {cashier_tok}"})
    assert cash_me.status_code == 200
    assert cash_me.json()["landing_path"] == "/admin/pos"

    # Owner-only routes denied for manager and cashier -> 403
    for token in (manager_tok, cashier_tok):
        hdr = {"Authorization": f"Bearer {token}"}
        assert client.get("/api/v1/users", headers=hdr).status_code == 403
        assert (
            client.patch(
                "/api/v1/users/usr-cashier/role", headers=hdr, json={"role": "manager"}
            ).status_code
            == 403
        )
        assert client.get("/api/v1/audit-logs?type=auth", headers=hdr).status_code == 403

    owner_hdr = {"Authorization": f"Bearer {owner_tok}"}
    assert client.get("/api/v1/users", headers=owner_hdr).status_code == 200
    assert client.get("/api/v1/audit-logs?type=auth", headers=owner_hdr).status_code == 200

    # Owner cannot change own role -> 403
    assert (
        client.patch(
            "/api/v1/users/usr-owner/role", headers=owner_hdr, json={"role": "manager"}
        ).status_code
        == 403
    )

    # Owner cannot deactivate self -> 403
    assert (
        client.patch(
            "/api/v1/users/usr-owner/status", headers=owner_hdr, json={"is_active": False}
        ).status_code
        == 403
    )

    # Last owner protection via second owner vs single owner
    db = test_env["db"]
    db.add_user(
        user_id="usr-owner-2",
        email=make_test_email("co-owner"),
        password=secrets.token_urlsafe(16),
        full_name="Co Owner",
        role="owner",
    )
    # Two owners exist -> demoting co-owner succeeds
    res_demote = client.patch(
        "/api/v1/users/usr-owner-2/role", headers=owner_hdr, json={"role": "manager"}
    )
    assert res_demote.status_code == 200
    assert res_demote.json()["role"] == "manager"

    # Promote back, verify service-level last-owner guard blocks demoting only active owner
    import asyncio
    import pytest
    from fastapi import HTTPException
    from app.core.security import AuthenticatedUser
    from app.schemas.users import UpdateUserRoleRequest
    from app.services.users_service import change_workspace_user_role

    caller_admin = AuthenticatedUser(
        id="usr-super",
        email="",
        full_name="System",
        role="owner",
        business_id=db.business_id,
        business_name="Test Workspace",
        currency="INR",
        is_active=True,
        permissions=[],
    )
    with pytest.raises(HTTPException) as exc_info:
        asyncio.run(
            change_workspace_user_role(
                target_user_id="usr-owner",
                payload=UpdateUserRoleRequest(role="cashier"),
                current_user=caller_admin,
                db=db,
            )
        )
    assert exc_info.value.status_code == 409


def test_cors_prod_docs_disabled_and_payload_limit(test_env):
    prod_settings = Settings(
        ENV="production",
        CORS_ORIGINS=["http://localhost:3000"],
        SUPABASE_URL="https://example-project.supabase.co",
        SUPABASE_SERVICE_ROLE_KEY=secrets.token_urlsafe(24),
        SUPABASE_JWT_SECRET=secrets.token_urlsafe(32),
        RATE_LIMIT_STORAGE_URL="memory://",
        MAX_JSON_BODY_BYTES=256,
    )
    prod_app = create_app(prod_settings)
    prod_client = TestClient(prod_app)

    assert prod_client.get("/docs").status_code == 404
    assert prod_client.get("/openapi.json").status_code == 404

    res = prod_client.get("/health", headers={"Origin": "https://evil.example"})
    assert res.headers.get("access-control-allow-origin") is None
    assert res.headers.get("strict-transport-security") is not None

    ok_cors = prod_client.get("/health", headers={"Origin": "http://localhost:3000"})
    assert ok_cors.headers.get("access-control-allow-origin") == "http://localhost:3000"

    big_payload = {"email": make_test_email("big"), "password": "x" * 400}
    too_large = prod_client.post("/api/v1/auth/login", json=big_payload)
    assert too_large.status_code == 413
