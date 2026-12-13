from __future__ import annotations

import secrets
import sys
import time
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any

import jwt
import pytest
from fastapi.testclient import TestClient

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.core.config import Settings
from app.core.rate_limiter import InMemoryRateLimitStore
from app.core.security import (
    get_rate_limit_store,
    reset_rate_limit_store_for_tests,
    set_sleep_fn_for_tests,
)
from app.db.supabase import SupabaseGateway, SupabaseGatewayError, get_supabase_gateway
from app.main import create_app


class FakeClock:
    def __init__(self, initial: float = 1_700_000_000.0) -> None:
        self.current = initial

    def __call__(self) -> float:
        return self.current

    def advance(self, seconds: float) -> None:
        self.current += seconds


class FakeSupabaseGateway(SupabaseGateway):
    """In-memory test double for Supabase Auth and PostgREST."""

    def __init__(self, settings: Settings) -> None:
        super().__init__(settings)
        self.business_id = "biz-test-0001"
        self.other_business_id = "biz-test-9999"
        self.users: dict[str, dict[str, Any]] = {}
        self.passwords: dict[str, str] = {}
        self.audit_logs: list[dict[str, Any]] = []

    def add_user(
        self,
        *,
        user_id: str,
        email: str,
        password: str,
        full_name: str,
        role: str,
        is_active: bool = True,
        business_id: str | None = "DEFAULT",
    ) -> dict[str, Any]:
        resolved_biz = self.business_id if business_id == "DEFAULT" else business_id
        rec = {
            "id": user_id,
            "email": email.lower(),
            "full_name": full_name,
            "role": role,
            "is_active": is_active,
            "business_id": resolved_biz,
            "business_name": "Test Workspace" if resolved_biz else None,
            "currency": "INR",
            "phone": None,
        }
        self.users[user_id] = rec
        self.passwords[email.lower()] = password
        return rec

    def _mint_jwt(self, user_id: str, email: str) -> str:
        now = datetime.now(timezone.utc)
        payload = {
            "sub": user_id,
            "email": email,
            "aud": self._settings.SUPABASE_JWT_AUDIENCE,
            "iss": self._settings.supabase_issuer,
            "iat": int(now.timestamp()),
            "exp": int((now + timedelta(hours=1)).timestamp()),
        }
        return jwt.encode(payload, self._settings.SUPABASE_JWT_SECRET, algorithm="HS256")

    async def sign_in_with_password(self, email: str, password: str) -> dict[str, Any]:
        norm = email.strip().lower()
        expected_pw = self.passwords.get(norm)
        user = next((u for u in self.users.values() if u["email"] == norm), None)
        if not user or expected_pw is None or password != expected_pw:
            raise SupabaseGatewayError(401, "INVALID_CREDENTIALS", "Email or password is incorrect.")
        token = self._mint_jwt(user["id"], norm)
        return {
            "access_token": token,
            "refresh_token": f"rtok_{user['id']}",
            "expires_in": 3600,
            "user_id": user["id"],
            "email": norm,
        }

    async def refresh_session(self, refresh_token: str) -> dict[str, Any]:
        if not refresh_token.startswith("rtok_"):
            raise SupabaseGatewayError(401, "INVALID_SESSION", "Authentication session expired.")
        uid = refresh_token[len("rtok_") :]
        user = self.users.get(uid)
        if not user:
            raise SupabaseGatewayError(401, "INVALID_SESSION", "Authentication session expired.")
        return {
            "access_token": self._mint_jwt(uid, user["email"]),
            "refresh_token": refresh_token,
            "expires_in": 3600,
            "user_id": uid,
            "email": user["email"],
        }

    async def request_password_reset(self, email: str, redirect_to: str | None = None) -> None:
        return None

    async def update_password_with_token(
        self, access_token: str, new_password: str
    ) -> dict[str, Any]:
        claims = jwt.decode(
            access_token,
            self._settings.SUPABASE_JWT_SECRET,
            algorithms=["HS256"],
            audience=self._settings.SUPABASE_JWT_AUDIENCE,
            issuer=self._settings.supabase_issuer,
        )
        uid = str(claims["sub"])
        user = self.users.get(uid)
        if not user:
            raise SupabaseGatewayError(400, "PASSWORD_UPDATE_FAILED", "Could not update password.")
        self.passwords[user["email"]] = new_password
        return {"user_id": uid, "email": user["email"]}

    async def get_profile_by_email(self, email: str) -> dict[str, Any] | None:
        norm = email.strip().lower()
        return next((u for u in self.users.values() if u["email"] == norm), None)

    async def get_user_workspace_context(self, user_id: str) -> dict[str, Any] | None:
        return self.users.get(user_id)

    async def complete_onboarding(
        self,
        *,
        user_id: str,
        business_name: str,
        owner_name: str,
        phone: str | None,
        email: str | None,
        currency: str,
    ) -> dict[str, Any]:
        user = self.users[user_id]
        user["business_id"] = "biz-new-1001"
        user["business_name"] = business_name
        user["full_name"] = owner_name
        user["role"] = "owner"
        return {"business_id": "biz-new-1001", "business_name": business_name, "role": "owner"}

    async def list_team_users(self, business_id: str) -> list[dict[str, Any]]:
        return [u for u in self.users.values() if u.get("business_id") == business_id]

    async def invite_team_user(
        self,
        *,
        business_id: str,
        email: str,
        full_name: str,
        role: str,
        phone: str | None = None,
    ) -> dict[str, Any]:
        uid = f"usr-inv-{len(self.users) + 1}"
        return self.add_user(
            user_id=uid,
            email=email,
            password=secrets.token_urlsafe(18),
            full_name=full_name,
            role=role,
            business_id=business_id,
        )

    async def update_user_role(
        self, *, business_id: str, target_user_id: str, new_role: str
    ) -> dict[str, Any] | None:
        u = self.users.get(target_user_id)
        if not u or u.get("business_id") != business_id:
            return None
        u["role"] = new_role
        return u

    async def update_user_status(
        self, *, business_id: str, target_user_id: str, is_active: bool
    ) -> dict[str, Any] | None:
        u = self.users.get(target_user_id)
        if not u or u.get("business_id") != business_id:
            return None
        u["is_active"] = is_active
        return u

    async def admin_set_user_password(
        self, *, target_user_id: str, new_password: str
    ) -> dict[str, Any]:
        u = self.users.get(target_user_id)
        if not u:
            raise SupabaseGatewayError(404, "NOT_FOUND", "User not found.")
        self.passwords[u["email"]] = new_password
        return {"user_id": target_user_id, "email": u["email"]}

    async def insert_audit_log(
        self,
        *,
        business_id: str | None,
        actor_id: str | None,
        actor_role: str | None,
        action: str,
        entity_type: str,
        entity_id: str | None = None,
        metadata: dict[str, Any] | None = None,
    ) -> None:
        self.audit_logs.insert(
            0,
            {
                "id": f"aud-{len(self.audit_logs) + 1}",
                "business_id": business_id,
                "actor_id": actor_id,
                "actor_role": actor_role,
                "action": action,
                "entity_type": entity_type,
                "entity_id": entity_id,
                "metadata": metadata or {},
                "created_at": datetime.now(timezone.utc).isoformat(),
            },
        )

    async def query_audit_logs(
        self,
        *,
        business_id: str,
        event_type: str | None = None,
        page: int = 1,
        page_size: int = 20,
    ) -> dict[str, Any]:
        rows = [
            row
            for row in self.audit_logs
            if (row.get("business_id") == business_id or row.get("business_id") is None)
            and (not event_type or row.get("entity_type") == event_type)
        ]
        offset = (page - 1) * page_size
        return {
            "items": rows[offset : offset + page_size],
            "total": len(rows),
            "page": page,
            "page_size": page_size,
        }


def make_test_email(tag: str) -> str:
    return f"{tag}" + chr(64) + "unitmail.com"


@pytest.fixture()
def test_env():
    clock = FakeClock()
    sleep_calls: list[float] = []

    async def fake_sleep(seconds: float) -> None:
        sleep_calls.append(seconds)

    set_sleep_fn_for_tests(fake_sleep)
    settings = Settings(
        ENV="test",
        CORS_ORIGINS=["http://localhost:3000"],
        TRUSTED_PROXIES=["10.0.0.1"],
        SUPABASE_URL="https://example-project.supabase.co",
        SUPABASE_SERVICE_ROLE_KEY=secrets.token_urlsafe(24),
        SUPABASE_JWT_SECRET=secrets.token_urlsafe(32),
        DEVICE_COOKIE_SECRET=secrets.token_urlsafe(32),
        RATE_LIMIT_STORAGE_URL="memory://",
        AUTH_MIN_RESPONSE_MS=0,
        AUTH_RESPONSE_JITTER_MS=0,
    )
    store = InMemoryRateLimitStore(clock=clock)
    reset_rate_limit_store_for_tests(store)

    db = FakeSupabaseGateway(settings)
    owner_email = make_test_email("alpha-owner")
    manager_email = make_test_email("alpha-manager")
    cashier_email = make_test_email("alpha-cashier")
    owner_pw = secrets.token_urlsafe(16)
    manager_pw = secrets.token_urlsafe(16)
    cashier_pw = secrets.token_urlsafe(16)

    db.add_user(
        user_id="usr-owner",
        email=owner_email,
        password=owner_pw,
        full_name="Mohammed Zaid",
        role="owner",
    )
    db.add_user(
        user_id="usr-manager",
        email=manager_email,
        password=manager_pw,
        full_name="Rehan",
        role="manager",
    )
    db.add_user(
        user_id="usr-cashier",
        email=cashier_email,
        password=cashier_pw,
        full_name="Malik",
        role="cashier",
    )

    app = create_app(settings)
    app.dependency_overrides[get_rate_limit_store] = lambda: store
    app.dependency_overrides[get_supabase_gateway] = lambda: db

    client = TestClient(app)
    yield {
        "app": app,
        "client": client,
        "db": db,
        "store": store,
        "clock": clock,
        "settings": settings,
        "sleep_calls": sleep_calls,
        "owner": {"id": "usr-owner", "email": owner_email, "password": owner_pw},
        "manager": {"id": "usr-manager", "email": manager_email, "password": manager_pw},
        "cashier": {"id": "usr-cashier", "email": cashier_email, "password": cashier_pw},
    }
    set_sleep_fn_for_tests(None)
    reset_rate_limit_store_for_tests(None)
