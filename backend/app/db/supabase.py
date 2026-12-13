from __future__ import annotations

from functools import lru_cache
from typing import Any

import httpx
from fastapi import Depends

from app.core.config import Settings, get_settings
from app.core.logging import api_logger, mask_email


class SupabaseGatewayError(Exception):
    def __init__(self, status_code: int, code: str, message: str) -> None:
        super().__init__(message)
        self.status_code = status_code
        self.code = code
        self.message = message


class SupabaseGateway:
    """Server-side wrapper for Supabase Auth and PostgREST using service-role key."""

    def __init__(self, settings: Settings) -> None:
        self._settings = settings

    @property
    def is_configured(self) -> bool:
        return bool(
            self._settings.SUPABASE_URL.strip()
            and self._settings.SUPABASE_SERVICE_ROLE_KEY.strip()
        )

    def _ensure_configured(self) -> None:
        if not self.is_configured:
            raise SupabaseGatewayError(
                503,
                "AUTH_UNAVAILABLE",
                "Authentication service is temporarily unavailable.",
            )

    def _service_headers(self, prefer: str | None = None) -> dict[str, str]:
        headers = {
            "apikey": self._settings.SUPABASE_SERVICE_ROLE_KEY,
            "Authorization": f"Bearer {self._settings.SUPABASE_SERVICE_ROLE_KEY}",
            "Content-Type": "application/json",
        }
        if prefer:
            headers["Prefer"] = prefer
        return headers

    def _auth_client_headers(self, user_token: str | None = None) -> dict[str, str]:
        api_key = (
            self._settings.SUPABASE_ANON_KEY.strip()
            or self._settings.SUPABASE_SERVICE_ROLE_KEY.strip()
        )
        headers = {
            "apikey": api_key,
            "Content-Type": "application/json",
        }
        if user_token:
            headers["Authorization"] = f"Bearer {user_token}"
        return headers

    async def sign_in_with_password(self, email: str, password: str) -> dict[str, Any]:
        self._ensure_configured()
        url = f"{self._settings.SUPABASE_URL.rstrip('/')}/auth/v1/token?grant_type=password"
        async with httpx.AsyncClient(timeout=self._settings.REQUEST_TIMEOUT_SECONDS) as client:
            resp = await client.post(
                url,
                headers=self._auth_client_headers(),
                json={"email": email.strip().lower(), "password": password},
            )
        if resp.status_code >= 400:
            raise SupabaseGatewayError(401, "INVALID_CREDENTIALS", "Email or password is incorrect.")
        data = resp.json()
        return {
            "access_token": data["access_token"],
            "refresh_token": data["refresh_token"],
            "expires_in": int(data.get("expires_in", 3600)),
            "user_id": data["user"]["id"],
            "email": data["user"].get("email", email.strip().lower()),
        }

    async def refresh_session(self, refresh_token: str) -> dict[str, Any]:
        self._ensure_configured()
        url = f"{self._settings.SUPABASE_URL.rstrip('/')}/auth/v1/token?grant_type=refresh_token"
        async with httpx.AsyncClient(timeout=self._settings.REQUEST_TIMEOUT_SECONDS) as client:
            resp = await client.post(
                url,
                headers=self._auth_client_headers(),
                json={"refresh_token": refresh_token},
            )
        if resp.status_code >= 400:
            raise SupabaseGatewayError(401, "INVALID_SESSION", "Authentication session expired.")
        data = resp.json()
        return {
            "access_token": data["access_token"],
            "refresh_token": data["refresh_token"],
            "expires_in": int(data.get("expires_in", 3600)),
            "user_id": data["user"]["id"],
            "email": data["user"].get("email", ""),
        }

    async def request_password_reset(self, email: str, redirect_to: str | None = None) -> None:
        if not self.is_configured:
            return
        url = f"{self._settings.SUPABASE_URL.rstrip('/')}/auth/v1/recover"
        payload: dict[str, Any] = {"email": email.strip().lower()}
        if redirect_to:
            payload["redirect_to"] = redirect_to
        async with httpx.AsyncClient(timeout=self._settings.REQUEST_TIMEOUT_SECONDS) as client:
            await client.post(url, headers=self._auth_client_headers(), json=payload)

    async def update_password_with_token(
        self, access_token: str, new_password: str
    ) -> dict[str, Any]:
        self._ensure_configured()
        url = f"{self._settings.SUPABASE_URL.rstrip('/')}/auth/v1/user"
        async with httpx.AsyncClient(timeout=self._settings.REQUEST_TIMEOUT_SECONDS) as client:
            resp = await client.put(
                url,
                headers=self._auth_client_headers(user_token=access_token),
                json={"password": new_password},
            )
        if resp.status_code >= 400:
            raise SupabaseGatewayError(400, "PASSWORD_UPDATE_FAILED", "Could not update password.")
        data = resp.json()
        return {"user_id": data.get("id"), "email": data.get("email")}

    async def get_profile_by_email(self, email: str) -> dict[str, Any] | None:
        if not self.is_configured:
            return None
        normalized = email.strip().lower()
        rest_base = f"{self._settings.SUPABASE_URL.rstrip('/')}/rest/v1"
        auth_admin = f"{self._settings.SUPABASE_URL.rstrip('/')}/auth/v1/admin/users"
        async with httpx.AsyncClient(timeout=self._settings.REQUEST_TIMEOUT_SECONDS) as client:
            resp = await client.get(
                auth_admin,
                headers=self._service_headers(),
                params={"filter": normalized, "per_page": "5"},
            )
            if resp.status_code >= 400:
                return None
            users = resp.json().get("users", [])
            matched = next(
                (u for u in users if str(u.get("email", "")).lower() == normalized),
                None,
            )
            if not matched:
                return None
            prof_resp = await client.get(
                f"{rest_base}/profiles",
                headers=self._service_headers(),
                params={"id": f"eq.{matched['id']}", "select": "id,business_id,full_name,role"},
            )
            if prof_resp.status_code >= 400:
                return None
            rows = prof_resp.json()
            if not rows:
                return None
            row = rows[0]
            row.setdefault("is_active", True)
            row["email"] = matched.get("email")
            return row

    async def get_user_workspace_context(self, user_id: str) -> dict[str, Any] | None:
        self._ensure_configured()
        rest_base = f"{self._settings.SUPABASE_URL.rstrip('/')}/rest/v1"
        async with httpx.AsyncClient(timeout=self._settings.REQUEST_TIMEOUT_SECONDS) as client:
            prof_resp = await client.get(
                f"{rest_base}/profiles",
                headers=self._service_headers(),
                params={
                    "id": f"eq.{user_id}",
                    "select": "id,business_id,full_name,phone,role",
                },
            )
            if prof_resp.status_code >= 400:
                raise SupabaseGatewayError(503, "DB_ERROR", "Unable to verify workspace profile.")
            rows = prof_resp.json()
            if not rows:
                return None
            profile = rows[0]
            profile.setdefault("is_active", True)
            business_name = None
            currency = "INR"
            if profile.get("business_id"):
                biz_resp = await client.get(
                    f"{rest_base}/businesses",
                    headers=self._service_headers(),
                    params={
                        "id": f"eq.{profile['business_id']}",
                        "select": "id,name,currency",
                    },
                )
                if biz_resp.status_code < 400 and biz_resp.json():
                    biz = biz_resp.json()[0]
                    business_name = biz.get("name")
                    currency = biz.get("currency", "INR")
            return {
                **profile,
                "business_name": business_name,
                "currency": currency,
            }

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
        self._ensure_configured()
        rest_base = f"{self._settings.SUPABASE_URL.rstrip('/')}/rest/v1"
        async with httpx.AsyncClient(timeout=self._settings.REQUEST_TIMEOUT_SECONDS) as client:
            biz_resp = await client.post(
                f"{rest_base}/businesses",
                headers=self._service_headers("return=representation"),
                json={
                    "owner_id": user_id,
                    "name": business_name.strip(),
                    "owner_name": owner_name.strip(),
                    "phone": phone,
                    "email": email,
                    "currency": currency,
                },
            )
            if biz_resp.status_code >= 400:
                raise SupabaseGatewayError(400, "ONBOARDING_FAILED", "Could not create business.")
            biz = biz_resp.json()[0]
            prof_resp = await client.post(
                f"{rest_base}/profiles?on_conflict=id",
                headers=self._service_headers("resolution=merge-duplicates,return=representation"),
                json={
                    "id": user_id,
                    "business_id": biz["id"],
                    "full_name": owner_name.strip(),
                    "phone": phone,
                    "role": "owner",
                },
            )
            if prof_resp.status_code >= 400:
                raise SupabaseGatewayError(400, "ONBOARDING_FAILED", "Could not bind owner profile.")
            return {"business_id": biz["id"], "business_name": biz["name"], "role": "owner"}

    async def list_team_users(self, business_id: str) -> list[dict[str, Any]]:
        self._ensure_configured()
        rest_base = f"{self._settings.SUPABASE_URL.rstrip('/')}/rest/v1"
        async with httpx.AsyncClient(timeout=self._settings.REQUEST_TIMEOUT_SECONDS) as client:
            resp = await client.get(
                f"{rest_base}/profiles",
                headers=self._service_headers(),
                params={
                    "business_id": f"eq.{business_id}",
                    "select": "id,business_id,full_name,phone,role,created_at,updated_at",
                    "order": "created_at.asc",
                },
            )
            if resp.status_code >= 400:
                raise SupabaseGatewayError(503, "DB_ERROR", "Unable to list workspace members.")
            return [{**row, "is_active": row.get("is_active", True)} for row in resp.json()]

    async def invite_team_user(
        self,
        *,
        business_id: str,
        email: str,
        full_name: str,
        role: str,
        phone: str | None = None,
    ) -> dict[str, Any]:
        self._ensure_configured()
        invite_url = f"{self._settings.SUPABASE_URL.rstrip('/')}/auth/v1/invite"
        rest_base = f"{self._settings.SUPABASE_URL.rstrip('/')}/rest/v1"
        async with httpx.AsyncClient(timeout=self._settings.REQUEST_TIMEOUT_SECONDS) as client:
            inv_resp = await client.post(
                invite_url,
                headers=self._service_headers(),
                json={
                    "email": email.strip().lower(),
                    "data": {"full_name": full_name.strip()},
                },
            )
            if inv_resp.status_code >= 400:
                raise SupabaseGatewayError(400, "INVITE_FAILED", "Could not invite team user.")
            invited = inv_resp.json()
            uid = invited.get("id") or invited.get("user", {}).get("id")
            prof_resp = await client.post(
                f"{rest_base}/profiles?on_conflict=id",
                headers=self._service_headers("resolution=merge-duplicates,return=representation"),
                json={
                    "id": uid,
                    "business_id": business_id,
                    "full_name": full_name.strip(),
                    "phone": phone,
                    "role": role,
                },
            )
            if prof_resp.status_code >= 400:
                raise SupabaseGatewayError(400, "INVITE_FAILED", "Could not provision user profile.")
            created = prof_resp.json()[0]
            created.setdefault("is_active", True)
            return created

    async def update_user_role(
        self, *, business_id: str, target_user_id: str, new_role: str
    ) -> dict[str, Any] | None:
        self._ensure_configured()
        rest_base = f"{self._settings.SUPABASE_URL.rstrip('/')}/rest/v1"
        async with httpx.AsyncClient(timeout=self._settings.REQUEST_TIMEOUT_SECONDS) as client:
            resp = await client.patch(
                f"{rest_base}/profiles",
                headers=self._service_headers("return=representation"),
                params={"id": f"eq.{target_user_id}", "business_id": f"eq.{business_id}"},
                json={"role": new_role},
            )
            if resp.status_code >= 400:
                raise SupabaseGatewayError(400, "UPDATE_FAILED", "Could not update user role.")
            rows = resp.json()
            return rows[0] if rows else None

    async def update_user_status(
        self, *, business_id: str, target_user_id: str, is_active: bool
    ) -> dict[str, Any] | None:
        self._ensure_configured()
        rest_base = f"{self._settings.SUPABASE_URL.rstrip('/')}/rest/v1"
        async with httpx.AsyncClient(timeout=self._settings.REQUEST_TIMEOUT_SECONDS) as client:
            resp = await client.patch(
                f"{rest_base}/profiles",
                headers=self._service_headers("return=representation"),
                params={"id": f"eq.{target_user_id}", "business_id": f"eq.{business_id}"},
                json={"is_active": is_active},
            )
            if resp.status_code >= 400:
                if "is_active" in resp.text or "PGRST204" in resp.text:
                    raise SupabaseGatewayError(
                        501,
                        "MIGRATION_REQUIRED",
                        "User status updates require adding profiles.is_active.",
                    )
                raise SupabaseGatewayError(400, "UPDATE_FAILED", "Could not update user status.")
            rows = resp.json()
            return rows[0] if rows else None

    async def admin_set_user_password(
        self, *, target_user_id: str, new_password: str
    ) -> dict[str, Any]:
        self._ensure_configured()
        url = f"{self._settings.SUPABASE_URL.rstrip('/')}/auth/v1/admin/users/{target_user_id}"
        async with httpx.AsyncClient(timeout=self._settings.REQUEST_TIMEOUT_SECONDS) as client:
            resp = await client.put(
                url,
                headers=self._service_headers(),
                json={"password": new_password},
            )
            if resp.status_code >= 400:
                raise SupabaseGatewayError(400, "RESET_FAILED", "Could not reset user password.")
            data = resp.json()
            return {"user_id": data.get("id"), "email": data.get("email")}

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
        safe_meta = dict(metadata or {})
        if "email" in safe_meta:
            safe_meta["email"] = mask_email(str(safe_meta["email"]))
        for forbidden in ("password", "token", "access_token", "refresh_token"):
            safe_meta.pop(forbidden, None)

        if not self.is_configured:
            api_logger.info(
                f"Audit event: {action}",
                extra={"user_id": actor_id, "meta": {"entity_type": entity_type, **safe_meta}},
            )
            return

        rest_base = f"{self._settings.SUPABASE_URL.rstrip('/')}/rest/v1"
        try:
            async with httpx.AsyncClient(timeout=5.0) as client:
                await client.post(
                    f"{rest_base}/audit_logs",
                    headers=self._service_headers(),
                    json={
                        "business_id": business_id,
                        "actor_id": actor_id,
                        "actor_role": actor_role,
                        "action": action,
                        "entity_type": entity_type,
                        "entity_id": entity_id,
                        "metadata": safe_meta,
                    },
                )
        except Exception:
            api_logger.warning(
                "Audit log DB persistence skipped cleanly",
                extra={"user_id": actor_id, "meta": {"action": action}},
            )

    async def query_audit_logs(
        self,
        *,
        business_id: str,
        event_type: str | None = None,
        page: int = 1,
        page_size: int = 20,
    ) -> dict[str, Any]:
        if not self.is_configured:
            return {"items": [], "total": 0, "page": page, "page_size": page_size}
        rest_base = f"{self._settings.SUPABASE_URL.rstrip('/')}/rest/v1"
        offset = (page - 1) * page_size
        params: dict[str, str] = {
            "business_id": f"eq.{business_id}",
            "order": "created_at.desc",
            "limit": str(page_size),
            "offset": str(offset),
        }
        if event_type:
            params["entity_type"] = f"eq.{event_type}"
        async with httpx.AsyncClient(timeout=self._settings.REQUEST_TIMEOUT_SECONDS) as client:
            resp = await client.get(
                f"{rest_base}/audit_logs",
                headers=self._service_headers("count=exact"),
                params=params,
            )
        if resp.status_code >= 400:
            if resp.status_code == 404 or "PGRST205" in resp.text:
                return {"items": [], "total": 0, "page": page, "page_size": page_size}
            raise SupabaseGatewayError(503, "DB_ERROR", "Unable to query audit logs.")
        content_range = resp.headers.get("content-range", "0/0")
        total_str = content_range.split("/")[-1]
        total = int(total_str) if total_str.isdigit() else len(resp.json())
        return {
            "items": resp.json(),
            "total": total,
            "page": page,
            "page_size": page_size,
        }


@lru_cache(maxsize=1)
def _cached_gateway() -> SupabaseGateway:
    return SupabaseGateway(get_settings())


def get_supabase_gateway(settings: Settings = Depends(get_settings)) -> SupabaseGateway:
    return SupabaseGateway(settings)
