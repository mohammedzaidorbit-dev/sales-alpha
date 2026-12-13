from __future__ import annotations

import getpass
import os
import re
import sys
from dataclasses import dataclass
from pathlib import Path

import httpx
from email_validator import EmailNotValidError, validate_email

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.core.config import get_settings
from app.core.logging import mask_email

COMMON_PASSWORDS = frozenset(
    {
        "123456789012",
        "password1234",
        "password123456",
        "qwertyuiop12",
        "admin1234567",
        "letmein12345",
        "welcome12345",
        "alphastock12",
        "alphastock123",
        "iloveyou1234",
        "000000000000",
        "111111111111",
    }
)


@dataclass(frozen=True)
class StaffSeedSpec:
    full_name: str
    role: str
    email: str
    password: str


def validate_staff_email(email: str) -> str:
    cleaned = email.strip().lower()
    if "@" not in cleaned:
        raise ValueError("Email must contain an @ and a valid domain.")
    local, domain = cleaned.split("@", 1)
    if "." not in domain or any(len(part) < 2 for part in domain.split(".")[-1:]):
        raise ValueError("Email must include a valid domain with TLD.")
    try:
        info = validate_email(cleaned, check_deliverability=False)
        return info.normalized.lower()
    except EmailNotValidError as exc:
        raise ValueError("Invalid email address format.") from exc


def validate_staff_password(
    *, password: str, full_name: str, email: str
) -> None:
    if len(password) < 12:
        raise ValueError("Password must be at least 12 characters long.")

    lowered = password.lower()
    if lowered in COMMON_PASSWORDS or re.fullmatch(r"(.)\1+", lowered):
        raise ValueError("Password is too common or repetitive.")

    # Reject passwords containing any name token (len >= 3)
    name_tokens = [tok.lower() for tok in re.split(r"\s+", full_name.strip()) if len(tok) >= 3]
    for tok in name_tokens:
        if tok in lowered:
            raise ValueError("Password must not contain the user's name.")

    # Reject passwords containing email local part or primary domain label
    normalized_email = email.strip().lower()
    if "@" in normalized_email:
        local, domain = normalized_email.split("@", 1)
        if len(local) >= 3 and local in lowered:
            raise ValueError("Password must not contain parts of the email address.")
        domain_label = domain.split(".")[0]
        if len(domain_label) >= 3 and domain_label in lowered:
            raise ValueError("Password must not contain the email domain.")


def validate_seed_users(users: list[StaffSeedSpec]) -> list[StaffSeedSpec]:
    if len(users) != 3:
        raise ValueError("Exactly three accounts (owner, manager, cashier) are required.")

    seen_emails: set[str] = set()
    seen_passwords: set[str] = set()
    validated: list[StaffSeedSpec] = []

    for spec in users:
        norm_email = validate_staff_email(spec.email)
        if norm_email in seen_emails:
            raise ValueError("Duplicate emails across users are not allowed.")
        seen_emails.add(norm_email)

        validate_staff_password(
            password=spec.password, full_name=spec.full_name, email=norm_email
        )
        if spec.password in seen_passwords:
            raise ValueError("Passwords cannot be reused across the three accounts.")
        seen_passwords.add(spec.password)

        validated.append(
            StaffSeedSpec(
                full_name=spec.full_name,
                role=spec.role,
                email=norm_email,
                password=spec.password,
            )
        )
    return validated


def _prompt_credentials(label: str, env_prefix: str) -> tuple[str, str]:
    env_email = os.getenv(f"{env_prefix}_EMAIL", "").strip()
    env_pw = os.getenv(f"{env_prefix}_PASSWORD", "")
    email = env_email or input(f"Enter email for {label}: ").strip()
    password = env_pw or getpass.getpass(f"Enter password (>=12 chars) for {label}: ")
    return email, password


def _safe_error_body(resp: httpx.Response, *, mask_for_email: str = "") -> str:
    try:
        raw = resp.text.strip()
    except Exception:
        return "(no response body)"
    if mask_for_email:
        raw = raw.replace(mask_for_email, mask_email(mask_for_email))
    return raw[:500] or "(empty response body)"


def _find_existing_auth_user_id(
    client: httpx.Client, base: str, headers: dict[str, str], email: str
) -> str | None:
    target = email.strip().lower()
    page = 1
    while page <= 20:
        resp = client.get(
            f"{base}/auth/v1/admin/users",
            headers=headers,
            params={"page": str(page), "per_page": "100"},
        )
        if resp.status_code >= 400:
            raise RuntimeError(
                f"Failed looking up existing auth user ({mask_email(target)}): "
                f"HTTP {resp.status_code} {_safe_error_body(resp, mask_for_email=target)}"
            )
        users = resp.json().get("users", [])
        for user in users:
            if str(user.get("email", "")).strip().lower() == target:
                return str(user["id"])
        if len(users) < 100:
            break
        page += 1
    return None


def provision_supabase_users(users: list[StaffSeedSpec]) -> None:
    settings = get_settings()
    if not settings.SUPABASE_URL or not settings.SUPABASE_SERVICE_ROLE_KEY:
        raise RuntimeError(
            "SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set in backend/.env."
        )

    base = settings.SUPABASE_URL.rstrip("/")
    headers = {
        "apikey": settings.SUPABASE_SERVICE_ROLE_KEY,
        "Authorization": f"Bearer {settings.SUPABASE_SERVICE_ROLE_KEY}",
        "Content-Type": "application/json",
    }

    created_ids: dict[str, str] = {}
    with httpx.Client(timeout=15.0) as client:
        for spec in users:
            resp = client.post(
                f"{base}/auth/v1/admin/users",
                headers=headers,
                json={
                    "email": spec.email,
                    "password": spec.password,
                    "email_confirm": True,
                    "user_metadata": {"full_name": spec.full_name},
                },
            )
            if resp.status_code < 400:
                uid = str(resp.json()["id"])
            else:
                existing_id = _find_existing_auth_user_id(
                    client, base, headers, spec.email
                )
                if not existing_id:
                    raise RuntimeError(
                        f"Failed provisioning {spec.role} ({mask_email(spec.email)}): "
                        f"HTTP {resp.status_code} {_safe_error_body(resp, mask_for_email=spec.email)}"
                    )
                upd_resp = client.put(
                    f"{base}/auth/v1/admin/users/{existing_id}",
                    headers=headers,
                    json={
                        "password": spec.password,
                        "email_confirm": True,
                        "user_metadata": {"full_name": spec.full_name},
                    },
                )
                if upd_resp.status_code >= 400:
                    raise RuntimeError(
                        f"Failed updating existing {spec.role} ({mask_email(spec.email)}): "
                        f"HTTP {upd_resp.status_code} {_safe_error_body(upd_resp, mask_for_email=spec.email)}"
                    )
                uid = existing_id
                print(
                    f"Reusing existing auth user for {spec.role}: {spec.full_name} ({mask_email(spec.email)})"
                )
            created_ids[spec.role] = uid

        owner_uid = created_ids["owner"]
        existing_biz_resp = client.get(
            f"{base}/rest/v1/businesses",
            headers=headers,
            params={"owner_id": f"eq.{owner_uid}", "select": "id", "limit": "1"},
        )
        if existing_biz_resp.status_code >= 400:
            raise RuntimeError(
                f"Failed checking existing business: HTTP {existing_biz_resp.status_code} "
                f"{_safe_error_body(existing_biz_resp)}"
            )
        existing_businesses = existing_biz_resp.json()
        if existing_businesses:
            business_id = existing_businesses[0]["id"]
            print(f"Reusing existing business ({business_id})")
        else:
            biz_resp = client.post(
                f"{base}/rest/v1/businesses",
                headers={**headers, "Prefer": "return=representation"},
                json={
                    "owner_id": owner_uid,
                    "name": settings.SEED_BUSINESS_NAME,
                    "owner_name": "Mohammed Zaid",
                    "currency": "INR",
                },
            )
            if biz_resp.status_code >= 400:
                raise RuntimeError(
                    f"Failed creating business: HTTP {biz_resp.status_code} "
                    f"{_safe_error_body(biz_resp)}"
                )
            business_id = biz_resp.json()[0]["id"]

        for spec in users:
            prof_resp = client.post(
                f"{base}/rest/v1/profiles?on_conflict=id",
                headers={**headers, "Prefer": "resolution=merge-duplicates"},
                json={
                    "id": created_ids[spec.role],
                    "business_id": business_id,
                    "full_name": spec.full_name,
                    "role": spec.role,
                },
            )
            if prof_resp.status_code >= 400:
                raise RuntimeError(
                    f"Failed creating profile for {spec.role}: HTTP {prof_resp.status_code} "
                    f"{_safe_error_body(prof_resp)}"
                )
            print(f"Provisioned {spec.role}: {spec.full_name} ({mask_email(spec.email)})")


def main() -> int:
    roles_spec = [
        ("Mohammed Zaid (owner)", "owner", "SEED_OWNER"),
        ("Rehan (manager)", "manager", "SEED_MANAGER"),
        ("Malik (cashier)", "cashier", "SEED_CASHIER"),
    ]
    collected: list[StaffSeedSpec] = []
    for label, role, env_prefix in roles_spec:
        email, password = _prompt_credentials(label, env_prefix)
        collected.append(
            StaffSeedSpec(
                full_name=label.split(" (", 1)[0],
                role=role,
                email=email,
                password=password,
            )
        )

    validated = validate_seed_users(collected)
    provision_supabase_users(validated)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
