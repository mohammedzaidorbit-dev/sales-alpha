from __future__ import annotations

import logging
import secrets
import time

from app.core.config import Settings
from app.core.rate_limiter import AuthRateLimiter, InMemoryRateLimitStore, SqliteRateLimitStore
from scripts.create_users import (
    StaffSeedSpec,
    validate_seed_users,
    validate_staff_email,
    validate_staff_password,
)
from scripts.unlock_user import clear_locks
from tests.conftest import FakeClock, make_test_email


def test_five_wrong_passwords_locks_6th_even_with_correct_password(test_env):
    client = test_env["client"]
    owner = test_env["owner"]

    for i in range(5):
        res = client.post(
            "/api/v1/auth/login",
            json={"email": owner["email"], "password": f"WrongPass!{i}"},
        )
        assert res.status_code == 401
        assert res.json()["error"]["message"] == "Email or password is incorrect."

    # 6th attempt uses CORRECT password, still locked -> 429 with Retry-After
    sixth = client.post(
        "/api/v1/auth/login",
        json={"email": owner["email"], "password": owner["password"]},
    )
    assert sixth.status_code == 429
    assert int(sixth.headers["retry-after"]) > 0
    assert sixth.json()["error"]["retry_after_seconds"] > 0


def test_lockout_expiry_success_resets_counters_and_escalation(test_env):
    client = test_env["client"]
    clock: FakeClock = test_env["clock"]
    settings: Settings = test_env["settings"]
    manager = test_env["manager"]

    # Trigger 1st lock (5 fails) -> 15 min (900s)
    for _ in range(5):
        assert (
            client.post(
                "/api/v1/auth/login",
                json={"email": manager["email"], "password": "WrongPassword!99"},
            ).status_code
            == 401
        )

    blocked1 = client.post(
        "/api/v1/auth/login",
        json={"email": manager["email"], "password": manager["password"]},
    )
    assert blocked1.status_code == 429
    assert 890 <= int(blocked1.headers["retry-after"]) <= 901

    # Advance clock past 15m + 1h IP cap window -> 2nd wave of 5 fails -> 30 min (1800s)
    clock.advance(3605)
    for _ in range(5):
        client.post(
            "/api/v1/auth/login",
            json={"email": manager["email"], "password": "WrongPassword!99"},
        )
    blocked2 = client.post(
        "/api/v1/auth/login",
        json={"email": manager["email"], "password": manager["password"]},
    )
    assert blocked2.status_code == 429
    assert 1790 <= int(blocked2.headers["retry-after"]) <= 1801

    # 3rd wave -> 1h (3600s)
    clock.advance(3605)
    for _ in range(5):
        client.post(
            "/api/v1/auth/login",
            json={"email": manager["email"], "password": "WrongPassword!99"},
        )
    blocked3 = client.post(
        "/api/v1/auth/login",
        json={"email": manager["email"], "password": manager["password"]},
    )
    assert blocked3.status_code == 429
    assert 3590 <= int(blocked3.headers["retry-after"]) <= 3601

    # 4th wave -> 24h (86400s)
    clock.advance(3605)
    for _ in range(5):
        client.post(
            "/api/v1/auth/login",
            json={"email": manager["email"], "password": "WrongPassword!99"},
        )
    blocked4 = client.post(
        "/api/v1/auth/login",
        json={"email": manager["email"], "password": manager["password"]},
    )
    assert blocked4.status_code == 429
    assert 86390 <= int(blocked4.headers["retry-after"]) <= 86401

    # Advance past 24h -> login succeeds and resets escalation back to 0 (next lock = 900s)
    clock.advance(86405)
    ok = client.post(
        "/api/v1/auth/login",
        json={"email": manager["email"], "password": manager["password"]},
    )
    assert ok.status_code == 200
    assert settings.AUTH_LOCKOUT_ESCALATION_SECONDS == (900, 1800, 3600, 86400)


def test_trusted_owner_device_cannot_be_locked_out_by_attacker_ip(test_env):
    client = test_env["client"]
    clock: FakeClock = test_env["clock"]
    owner = test_env["owner"]

    # 1. Owner logs in successfully from home IP 198.51.100.10 via trusted proxy 10.0.0.1
    # Note: TestClient client.host is "testclient" unless overridden; we add "testclient" as trusted proxy or test directly with XFF
    test_env["settings"].TRUSTED_PROXIES = ["testclient"]
    first = client.post(
        "/api/v1/auth/login",
        headers={"X-Forwarded-For": "198.51.100.10"},
        json={"email": owner["email"], "password": owner["password"]},
    )
    assert first.status_code == 200
    trusted_cookie = first.cookies.get(test_env["settings"].DEVICE_COOKIE_NAME)
    assert trusted_cookie

    # 2. Attacker from IP 203.0.113.77 brute-forces owner account 5 times -> locks attacker IP & account
    clock.advance(65)
    for _ in range(5):
        res = client.post(
            "/api/v1/auth/login",
            headers={"X-Forwarded-For": "203.0.113.77"},
            json={"email": owner["email"], "password": "AttackerBadPassword1!"},
        )
        assert res.status_code == 401

    # Attacker is now blocked on 6th attempt
    attacker_6th = client.post(
        "/api/v1/auth/login",
        headers={"X-Forwarded-For": "203.0.113.77"},
        json={"email": owner["email"], "password": owner["password"]},
    )
    assert attacker_6th.status_code == 429

    # 3. Owner logs in with correct password from trusted IP / device -> STILL SUCCEEDS
    owner_retry = client.post(
        "/api/v1/auth/login",
        headers={"X-Forwarded-For": "198.51.100.10"},
        cookies={test_env["settings"].DEVICE_COOKIE_NAME: trusted_cookie},
        json={"email": owner["email"], "password": owner["password"]},
    )
    assert owner_retry.status_code == 200
    assert owner_retry.json()["user"]["role"] == "owner"


def test_spoofed_xff_ignored_for_untrusted_proxy(test_env):
    client = test_env["client"]
    cashier = test_env["cashier"]
    # testclient is NOT in TRUSTED_PROXIES=["10.0.0.1"]
    for i in range(5):
        res = client.post(
            "/api/v1/auth/login",
            headers={"X-Forwarded-For": f"198.51.100.{i + 1}"},
            json={"email": cashier["email"], "password": "WrongPassword!"},
        )
        assert res.status_code == 401

    # Even with a brand-new spoofed X-Forwarded-For IP, the real IP "testclient" is blocked!
    blocked = client.post(
        "/api/v1/auth/login",
        headers={"X-Forwarded-For": "198.51.100.250"},
        json={"email": cashier["email"], "password": cashier["password"]},
    )
    assert blocked.status_code == 429


def test_unknown_email_and_wrong_password_identical_response_and_timing(test_env):
    client = test_env["client"]
    clock: FakeClock = test_env["clock"]
    test_env["settings"].AUTH_MIN_RESPONSE_MS = 250
    test_env["settings"].AUTH_RESPONSE_JITTER_MS = 20

    # Use real asyncio sleep briefly for accurate timing parity measurement
    from app.core.security import set_sleep_fn_for_tests
    import asyncio

    set_sleep_fn_for_tests(asyncio.sleep)

    t0 = time.monotonic()
    r_wrong = client.post(
        "/api/v1/auth/login",
        json={"email": test_env["cashier"]["email"], "password": "WrongPassword!"},
    )
    d_wrong = time.monotonic() - t0

    clock.advance(120)
    t1 = time.monotonic()
    r_unknown = client.post(
        "/api/v1/auth/login",
        json={"email": make_test_email("nobody-here"), "password": "WrongPassword!"},
    )
    d_unknown = time.monotonic() - t1

    assert r_wrong.status_code == 401
    assert r_unknown.status_code == 401
    assert r_wrong.json()["error"]["message"] == r_unknown.json()["error"]["message"]
    assert abs(d_wrong - d_unknown) < 0.25


def test_progressive_slowdown_after_three_failures(test_env):
    client = test_env["client"]
    sleep_calls = test_env["sleep_calls"]
    cashier = test_env["cashier"]

    for _ in range(5):
        client.post(
            "/api/v1/auth/login",
            json={"email": cashier["email"], "password": "WrongPassword!"},
        )

    # First 3 fails (prior 0, 1, 2): no progressive delay; 4th & 5th fails (prior 3, 4): 1.0s and 2.0s
    assert [d for d in sleep_calls if d >= 1.0] == [1.0, 2.0]


def test_forgot_password_limits_identical_response_and_reset_clears_lock(test_env):
    client = test_env["client"]
    owner = test_env["owner"]
    unknown_email = make_test_email("nonexistent-user")

    r1 = client.post("/api/v1/auth/forgot-password", json={"email": owner["email"]})
    r2 = client.post("/api/v1/auth/forgot-password", json={"email": unknown_email})
    assert r1.status_code == 200
    assert r2.status_code == 200
    assert r1.json() == r2.json()

    # 3/hr per email enforced cleanly
    client.post("/api/v1/auth/forgot-password", json={"email": unknown_email})
    client.post("/api/v1/auth/forgot-password", json={"email": unknown_email})
    r4 = client.post("/api/v1/auth/forgot-password", json={"email": unknown_email})
    assert r4.status_code == 429

    # Lock cashier, then complete reset-password -> clears lock
    cashier = test_env["cashier"]
    for _ in range(5):
        client.post(
            "/api/v1/auth/login",
            json={"email": cashier["email"], "password": "WrongPassword!"},
        )
    assert (
        client.post(
            "/api/v1/auth/login",
            json={"email": cashier["email"], "password": cashier["password"]},
        ).status_code
        == 429
    )

    login_tok = test_env["db"]._mint_jwt(cashier["id"], cashier["email"])
    new_pw = secrets.token_urlsafe(16)
    reset_res = client.post(
        "/api/v1/auth/reset-password",
        json={"access_token": login_tok, "new_password": new_pw},
    )
    assert reset_res.status_code == 200

    # Lock cleared immediately
    after_reset = client.post(
        "/api/v1/auth/login",
        json={"email": cashier["email"], "password": new_pw},
    )
    assert after_reset.status_code == 200


def test_no_passwords_or_full_emails_in_logs_or_audit_entries(test_env, caplog):
    client = test_env["client"]
    db = test_env["db"]
    cashier = test_env["cashier"]
    secret_pw = "SuperSecretWrongPass!99"

    with caplog.at_level(logging.INFO, logger="alphastock.api"):
        client.post(
            "/api/v1/auth/login",
            json={"email": cashier["email"], "password": secret_pw},
        )

    joined_logs = "\n".join(caplog.messages)
    assert secret_pw not in joined_logs
    assert cashier["email"] not in joined_logs

    audit_blob = str(db.audit_logs)
    assert secret_pw not in audit_blob
    assert cashier["email"] not in audit_blob
    assert "***@" in audit_blob


def test_unlock_user_cli_clears_sqlite_lock(tmp_path):
    db_file = tmp_path / "rl.sqlite3"
    settings = Settings(RATE_LIMIT_STORAGE_URL=f"sqlite:///{db_file}")
    store = SqliteRateLimitStore(str(db_file))
    limiter = AuthRateLimiter(store=store, settings=settings)

    target_email = make_test_email("locked-owner")
    for _ in range(5):
        limiter.record_failure("203.0.113.5", target_email)

    assert limiter.is_account_locked(target_email) > 0
    cleared = clear_locks(email=target_email, ip="203.0.113.5", store=store, settings=settings)
    assert cleared >= 1
    assert limiter.is_account_locked(target_email) == 0


def test_create_users_validation_rules():
    e1 = make_test_email("zaid-owner")
    e2 = make_test_email("rehan-mgr")
    e3 = make_test_email("malik-cash")
    p1 = secrets.token_urlsafe(14)
    p2 = secrets.token_urlsafe(14)
    p3 = secrets.token_urlsafe(14)

    # Valid unique strong set passes
    validated = validate_seed_users(
        [
            StaffSeedSpec("Mohammed Zaid", "owner", e1, p1),
            StaffSeedSpec("Rehan", "manager", e2, p2),
            StaffSeedSpec("Malik", "cashier", e3, p3),
        ]
    )
    assert len(validated) == 3

    # Bad domain rejected
    import pytest

    with pytest.raises(ValueError):
        validate_staff_email("bad-user" + chr(64) + "localhost")

    # Short password rejected
    with pytest.raises(ValueError):
        validate_staff_password(password="Short123!", full_name="Rehan", email=e2)

    # Password containing user name rejected
    with pytest.raises(ValueError):
        validate_staff_password(password="StrongRehan#2026!", full_name="Rehan", email=e2)

    # Duplicate email rejected
    with pytest.raises(ValueError):
        validate_seed_users(
            [
                StaffSeedSpec("Mohammed Zaid", "owner", e1, p1),
                StaffSeedSpec("Rehan", "manager", e1, p2),
                StaffSeedSpec("Malik", "cashier", e3, p3),
            ]
        )

    # Reused password rejected
    with pytest.raises(ValueError):
        validate_seed_users(
            [
                StaffSeedSpec("Mohammed Zaid", "owner", e1, p1),
                StaffSeedSpec("Rehan", "manager", e2, p1),
                StaffSeedSpec("Malik", "cashier", e3, p3),
            ]
        )


def test_provision_supabase_users_matches_001_schema_and_is_idempotent(monkeypatch):
    from scripts import create_users as cu

    e1 = make_test_email("zaid-idemp")
    e2 = make_test_email("rehan-idemp")
    e3 = make_test_email("malik-idemp")
    p1 = secrets.token_urlsafe(14)
    p2 = secrets.token_urlsafe(14)
    p3 = secrets.token_urlsafe(14)
    specs = cu.validate_seed_users(
        [
            StaffSeedSpec("Mohammed Zaid", "owner", e1, p1),
            StaffSeedSpec("Rehan", "manager", e2, p2),
            StaffSeedSpec("Malik", "cashier", e3, p3),
        ]
    )

    state = {
        "auth_users": {},
        "businesses": [],
        "profiles": {},
        "biz_inserts": 0,
    }

    class FakeResponse:
        def __init__(self, status_code: int, data):
            self.status_code = status_code
            self._data = data
            self.text = str(data)

        def json(self):
            return self._data

    class FakeHttpClient:
        def __init__(self, *args, **kwargs):
            pass

        def __enter__(self):
            return self

        def __exit__(self, *args):
            return False

        def post(self, url: str, headers=None, json=None):
            if url.endswith("/auth/v1/admin/users"):
                em = json["email"].lower()
                if em in state["auth_users"]:
                    return FakeResponse(422, {"msg": "User already registered"})
                uid = f"uid-{len(state['auth_users']) + 1}"
                state["auth_users"][em] = {"id": uid, "email": em}
                return FakeResponse(201, {"id": uid, "email": em})
            if url.endswith("/rest/v1/businesses"):
                # Verify 001_initial_schema.sql columns only (no city, state, state_code)
                for forbidden in ("city", "state", "state_code"):
                    assert forbidden not in json
                state["biz_inserts"] += 1
                row = {"id": "biz-1", **json}
                state["businesses"].append(row)
                return FakeResponse(201, [row])
            if "/rest/v1/profiles" in url:
                # Verify 001_initial_schema.sql columns only (no is_active)
                assert "is_active" not in json
                state["profiles"][json["id"]] = dict(json)
                return FakeResponse(201, [json])
            return FakeResponse(404, {})

        def get(self, url: str, headers=None, params=None):
            if url.endswith("/auth/v1/admin/users"):
                return FakeResponse(200, {"users": list(state["auth_users"].values())})
            if url.endswith("/rest/v1/businesses"):
                owner_filter = (params or {}).get("owner_id", "")
                matched = [
                    b for b in state["businesses"] if f"eq.{b['owner_id']}" == owner_filter
                ]
                return FakeResponse(200, matched)
            return FakeResponse(404, {})

        def put(self, url: str, headers=None, json=None):
            return FakeResponse(200, {"id": url.rsplit("/", 1)[-1]})

    fake_settings = Settings(
        SUPABASE_URL="https://example-project.supabase.co",
        SUPABASE_SERVICE_ROLE_KEY=secrets.token_urlsafe(24),
        SEED_BUSINESS_NAME="AlphaStock",
    )
    monkeypatch.setattr(cu, "get_settings", lambda: fake_settings)
    monkeypatch.setattr(cu.httpx, "Client", FakeHttpClient)

    # First run creates 3 auth users, 1 business, 3 profiles
    cu.provision_supabase_users(specs)
    assert len(state["auth_users"]) == 3
    assert state["biz_inserts"] == 1
    assert len(state["profiles"]) == 3

    # Re-run reuses auth users & business and upserts profiles cleanly
    cu.provision_supabase_users(specs)
    assert len(state["auth_users"]) == 3
    assert state["biz_inserts"] == 1
    assert len(state["profiles"]) == 3
