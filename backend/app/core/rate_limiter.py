from __future__ import annotations

import ipaddress
import json
import sqlite3
import threading
import time
from dataclasses import dataclass
from pathlib import Path
from typing import Callable, Protocol

from starlette.requests import Request

from app.core.config import Settings


@dataclass(frozen=True)
class RateLimitDecision:
    allowed: bool
    limit: int
    remaining: int
    reset_epoch: int
    retry_after_seconds: int = 0
    reason: str = "ok"


class RateLimitStore(Protocol):
    def now(self) -> float: ...
    def check_and_add_event(
        self, key: str, window_seconds: int, limit: int
    ) -> RateLimitDecision: ...
    def count_events(self, key: str, window_seconds: int) -> int: ...
    def add_event(self, key: str, window_seconds: int) -> int: ...
    def clear_key(self, key: str) -> None: ...
    def clear_prefix(self, prefix: str) -> int: ...
    def get_lock(self, key: str) -> tuple[float, int] | None: ...
    def set_lock(self, key: str, locked_until: float, violations: int) -> None: ...
    def clear_lock(self, key: str, reset_violations: bool = True) -> None: ...
    def get_violations(self, key: str) -> int: ...
    def is_trusted_owner_ip(self, email_key: str, ip: str) -> bool: ...
    def add_trusted_owner_ip(self, email_key: str, ip: str, ttl_seconds: int) -> None: ...
    def mark_owner_notified(self, email_key: str, lock_until: float) -> bool: ...


class InMemoryRateLimitStore:
    """Thread-safe in-memory moving-window and escalating-lockout store."""

    def __init__(self, clock: Callable[[], float] | None = None) -> None:
        self._clock = clock or time.time
        self._lock = threading.RLock()
        self._events: dict[str, list[float]] = {}
        self._locks: dict[str, tuple[float, int]] = {}  # key -> (locked_until, violations)
        self._trusted_ips: dict[tuple[str, str], float] = {}
        self._notified_locks: dict[str, float] = {}

    def now(self) -> float:
        return float(self._clock())

    def _prune(self, key: str, window_seconds: int, current: float) -> list[float]:
        cutoff = current - window_seconds
        arr = [ts for ts in self._events.get(key, []) if ts > cutoff]
        if arr:
            self._events[key] = arr
        else:
            self._events.pop(key, None)
        return arr

    def check_and_add_event(
        self, key: str, window_seconds: int, limit: int
    ) -> RateLimitDecision:
        with self._lock:
            current = self.now()
            arr = self._prune(key, window_seconds, current)
            count = len(arr)
            oldest = arr[0] if arr else current
            reset_epoch = int(oldest + window_seconds) + 1
            if count >= limit:
                retry_after = max(int(oldest + window_seconds - current) + 1, 1)
                return RateLimitDecision(
                    allowed=False,
                    limit=limit,
                    remaining=0,
                    reset_epoch=reset_epoch,
                    retry_after_seconds=retry_after,
                    reason="rate_limit_exceeded",
                )
            arr.append(current)
            self._events[key] = arr
            return RateLimitDecision(
                allowed=True,
                limit=limit,
                remaining=max(limit - (count + 1), 0),
                reset_epoch=int(arr[0] + window_seconds) + 1,
                retry_after_seconds=0,
            )

    def count_events(self, key: str, window_seconds: int) -> int:
        with self._lock:
            return len(self._prune(key, window_seconds, self.now()))

    def add_event(self, key: str, window_seconds: int) -> int:
        with self._lock:
            current = self.now()
            arr = self._prune(key, window_seconds, current)
            arr.append(current)
            self._events[key] = arr
            return len(arr)

    def clear_key(self, key: str) -> None:
        with self._lock:
            self._events.pop(key, None)

    def clear_prefix(self, prefix: str) -> int:
        with self._lock:
            removed = 0
            for k in [key for key in self._events if key.startswith(prefix)]:
                self._events.pop(k, None)
                removed += 1
            for k in [key for key in self._locks if key.startswith(prefix)]:
                self._locks.pop(k, None)
                removed += 1
            return removed

    def get_lock(self, key: str) -> tuple[float, int] | None:
        with self._lock:
            entry = self._locks.get(key)
            if not entry:
                return None
            locked_until, violations = entry
            if locked_until <= self.now():
                return (0.0, violations)
            return entry

    def set_lock(self, key: str, locked_until: float, violations: int) -> None:
        with self._lock:
            self._locks[key] = (locked_until, violations)

    def clear_lock(self, key: str, reset_violations: bool = True) -> None:
        with self._lock:
            if reset_violations:
                self._locks.pop(key, None)
            elif key in self._locks:
                _, v = self._locks[key]
                self._locks[key] = (0.0, v)

    def get_violations(self, key: str) -> int:
        with self._lock:
            entry = self._locks.get(key)
            return entry[1] if entry else 0

    def is_trusted_owner_ip(self, email_key: str, ip: str) -> bool:
        with self._lock:
            exp = self._trusted_ips.get((email_key, ip))
            if not exp:
                return False
            if exp <= self.now():
                self._trusted_ips.pop((email_key, ip), None)
                return False
            return True

    def add_trusted_owner_ip(self, email_key: str, ip: str, ttl_seconds: int) -> None:
        with self._lock:
            self._trusted_ips[(email_key, ip)] = self.now() + ttl_seconds

    def mark_owner_notified(self, email_key: str, lock_until: float) -> bool:
        with self._lock:
            prev = self._notified_locks.get(email_key)
            if prev is not None and abs(prev - lock_until) < 1.0:
                return False
            self._notified_locks[email_key] = lock_until
            return True


class SqliteRateLimitStore:
    """SQLite-backed local rate-limit store shared cleanly across uvicorn and CLI tools."""

    def __init__(self, db_path: str, clock: Callable[[], float] | None = None) -> None:
        self._db_path = db_path
        self._clock = clock or time.time
        self._lock = threading.RLock()
        if db_path != ":memory:":
            Path(db_path).parent.mkdir(parents=True, exist_ok=True)
        self._init_db()

    def _connect(self) -> sqlite3.Connection:
        conn = sqlite3.connect(self._db_path, timeout=5.0, check_same_thread=False)
        conn.execute("PRAGMA journal_mode=WAL;")
        return conn

    def _init_db(self) -> None:
        with self._lock, self._connect() as conn:
            conn.execute(
                "CREATE TABLE IF NOT EXISTS rl_events (k TEXT NOT NULL, ts REAL NOT NULL)"
            )
            conn.execute("CREATE INDEX IF NOT EXISTS idx_rl_events_k_ts ON rl_events(k, ts)")
            conn.execute(
                "CREATE TABLE IF NOT EXISTS rl_locks (k TEXT PRIMARY KEY, locked_until REAL NOT NULL, violations INTEGER NOT NULL DEFAULT 0)"
            )
            conn.execute(
                "CREATE TABLE IF NOT EXISTS rl_trusted_ips (email_key TEXT NOT NULL, ip TEXT NOT NULL, exp REAL NOT NULL, PRIMARY KEY (email_key, ip))"
            )
            conn.execute(
                "CREATE TABLE IF NOT EXISTS rl_notified (email_key TEXT PRIMARY KEY, lock_until REAL NOT NULL)"
            )
            conn.commit()

    def now(self) -> float:
        return float(self._clock())

    def check_and_add_event(
        self, key: str, window_seconds: int, limit: int
    ) -> RateLimitDecision:
        with self._lock, self._connect() as conn:
            current = self.now()
            cutoff = current - window_seconds
            conn.execute("DELETE FROM rl_events WHERE k = ? AND ts <= ?", (key, cutoff))
            rows = conn.execute(
                "SELECT ts FROM rl_events WHERE k = ? ORDER BY ts ASC", (key,)
            ).fetchall()
            count = len(rows)
            oldest = float(rows[0][0]) if rows else current
            reset_epoch = int(oldest + window_seconds) + 1
            if count >= limit:
                retry_after = max(int(oldest + window_seconds - current) + 1, 1)
                conn.commit()
                return RateLimitDecision(
                    allowed=False,
                    limit=limit,
                    remaining=0,
                    reset_epoch=reset_epoch,
                    retry_after_seconds=retry_after,
                    reason="rate_limit_exceeded",
                )
            conn.execute("INSERT INTO rl_events (k, ts) VALUES (?, ?)", (key, current))
            conn.commit()
            return RateLimitDecision(
                allowed=True,
                limit=limit,
                remaining=max(limit - (count + 1), 0),
                reset_epoch=int(oldest + window_seconds) + 1 if rows else int(current + window_seconds) + 1,
                retry_after_seconds=0,
            )

    def count_events(self, key: str, window_seconds: int) -> int:
        with self._lock, self._connect() as conn:
            cutoff = self.now() - window_seconds
            conn.execute("DELETE FROM rl_events WHERE k = ? AND ts <= ?", (key, cutoff))
            row = conn.execute("SELECT COUNT(*) FROM rl_events WHERE k = ?", (key,)).fetchone()
            conn.commit()
            return int(row[0]) if row else 0

    def add_event(self, key: str, window_seconds: int) -> int:
        with self._lock, self._connect() as conn:
            current = self.now()
            cutoff = current - window_seconds
            conn.execute("DELETE FROM rl_events WHERE k = ? AND ts <= ?", (key, cutoff))
            conn.execute("INSERT INTO rl_events (k, ts) VALUES (?, ?)", (key, current))
            row = conn.execute("SELECT COUNT(*) FROM rl_events WHERE k = ?", (key,)).fetchone()
            conn.commit()
            return int(row[0]) if row else 0

    def clear_key(self, key: str) -> None:
        with self._lock, self._connect() as conn:
            conn.execute("DELETE FROM rl_events WHERE k = ?", (key,))
            conn.commit()

    def clear_prefix(self, prefix: str) -> int:
        with self._lock, self._connect() as conn:
            like_pattern = f"{prefix}%"
            c1 = conn.execute("DELETE FROM rl_events WHERE k LIKE ?", (like_pattern,)).rowcount
            c2 = conn.execute("DELETE FROM rl_locks WHERE k LIKE ?", (like_pattern,)).rowcount
            conn.commit()
            return int(c1 or 0) + int(c2 or 0)

    def get_lock(self, key: str) -> tuple[float, int] | None:
        with self._lock, self._connect() as conn:
            row = conn.execute(
                "SELECT locked_until, violations FROM rl_locks WHERE k = ?", (key,)
            ).fetchone()
            if not row:
                return None
            locked_until, violations = float(row[0]), int(row[1])
            if locked_until <= self.now():
                return (0.0, violations)
            return (locked_until, violations)

    def set_lock(self, key: str, locked_until: float, violations: int) -> None:
        with self._lock, self._connect() as conn:
            conn.execute(
                """
                INSERT INTO rl_locks (k, locked_until, violations) VALUES (?, ?, ?)
                ON CONFLICT(k) DO UPDATE SET locked_until = excluded.locked_until, violations = excluded.violations
                """,
                (key, locked_until, violations),
            )
            conn.commit()

    def clear_lock(self, key: str, reset_violations: bool = True) -> None:
        with self._lock, self._connect() as conn:
            if reset_violations:
                conn.execute("DELETE FROM rl_locks WHERE k = ?", (key,))
            else:
                conn.execute("UPDATE rl_locks SET locked_until = 0.0 WHERE k = ?", (key,))
            conn.commit()

    def get_violations(self, key: str) -> int:
        with self._lock, self._connect() as conn:
            row = conn.execute("SELECT violations FROM rl_locks WHERE k = ?", (key,)).fetchone()
            return int(row[0]) if row else 0

    def is_trusted_owner_ip(self, email_key: str, ip: str) -> bool:
        with self._lock, self._connect() as conn:
            row = conn.execute(
                "SELECT exp FROM rl_trusted_ips WHERE email_key = ? AND ip = ?",
                (email_key, ip),
            ).fetchone()
            if not row:
                return False
            if float(row[0]) <= self.now():
                conn.execute(
                    "DELETE FROM rl_trusted_ips WHERE email_key = ? AND ip = ?",
                    (email_key, ip),
                )
                conn.commit()
                return False
            return True

    def add_trusted_owner_ip(self, email_key: str, ip: str, ttl_seconds: int) -> None:
        with self._lock, self._connect() as conn:
            exp = self.now() + ttl_seconds
            conn.execute(
                """
                INSERT INTO rl_trusted_ips (email_key, ip, exp) VALUES (?, ?, ?)
                ON CONFLICT(email_key, ip) DO UPDATE SET exp = excluded.exp
                """,
                (email_key, ip, exp),
            )
            conn.commit()

    def mark_owner_notified(self, email_key: str, lock_until: float) -> bool:
        with self._lock, self._connect() as conn:
            row = conn.execute(
                "SELECT lock_until FROM rl_notified WHERE email_key = ?", (email_key,)
            ).fetchone()
            if row and abs(float(row[0]) - lock_until) < 1.0:
                return False
            conn.execute(
                """
                INSERT INTO rl_notified (email_key, lock_until) VALUES (?, ?)
                ON CONFLICT(email_key) DO UPDATE SET lock_until = excluded.lock_until
                """,
                (email_key, lock_until),
            )
            conn.commit()
            return True


class RedisRateLimitStore:
    """Optional Redis-backed rate-limit store selected by RATE_LIMIT_STORAGE_URL."""

    def __init__(self, redis_url: str, clock: Callable[[], float] | None = None) -> None:
        import redis

        self._client = redis.Redis.from_url(redis_url, decode_responses=True)
        self._clock = clock or time.time

    def now(self) -> float:
        return float(self._clock())

    def check_and_add_event(
        self, key: str, window_seconds: int, limit: int
    ) -> RateLimitDecision:
        current = self.now()
        cutoff = current - window_seconds
        rkey = f"rl:ev:{key}"
        pipe = self._client.pipeline()
        pipe.zremrangebyscore(rkey, "-inf", cutoff)
        pipe.zrange(rkey, 0, -1, withscores=True)
        _, entries = pipe.execute()
        count = len(entries)
        oldest = float(entries[0][1]) if entries else current
        reset_epoch = int(oldest + window_seconds) + 1
        if count >= limit:
            retry_after = max(int(oldest + window_seconds - current) + 1, 1)
            return RateLimitDecision(
                allowed=False,
                limit=limit,
                remaining=0,
                reset_epoch=reset_epoch,
                retry_after_seconds=retry_after,
                reason="rate_limit_exceeded",
            )
        member = f"{current}:{time.perf_counter_ns()}"
        pipe = self._client.pipeline()
        pipe.zadd(rkey, {member: current})
        pipe.expire(rkey, window_seconds + 5)
        pipe.execute()
        return RateLimitDecision(
            allowed=True,
            limit=limit,
            remaining=max(limit - (count + 1), 0),
            reset_epoch=reset_epoch,
            retry_after_seconds=0,
        )

    def count_events(self, key: str, window_seconds: int) -> int:
        rkey = f"rl:ev:{key}"
        cutoff = self.now() - window_seconds
        self._client.zremrangebyscore(rkey, "-inf", cutoff)
        return int(self._client.zcard(rkey))

    def add_event(self, key: str, window_seconds: int) -> int:
        rkey = f"rl:ev:{key}"
        current = self.now()
        cutoff = current - window_seconds
        member = f"{current}:{time.perf_counter_ns()}"
        pipe = self._client.pipeline()
        pipe.zremrangebyscore(rkey, "-inf", cutoff)
        pipe.zadd(rkey, {member: current})
        pipe.expire(rkey, window_seconds + 5)
        pipe.zcard(rkey)
        res = pipe.execute()
        return int(res[-1])

    def clear_key(self, key: str) -> None:
        self._client.delete(f"rl:ev:{key}")

    def clear_prefix(self, prefix: str) -> int:
        removed = 0
        for pattern in (f"rl:ev:{prefix}*", f"rl:lock:{prefix}*"):
            keys = list(self._client.scan_iter(match=pattern))
            if keys:
                removed += int(self._client.delete(*keys))
        return removed

    def get_lock(self, key: str) -> tuple[float, int] | None:
        raw = self._client.get(f"rl:lock:{key}")
        if not raw:
            return None
        data = json.loads(raw)
        locked_until = float(data["locked_until"])
        violations = int(data["violations"])
        if locked_until <= self.now():
            return (0.0, violations)
        return (locked_until, violations)

    def set_lock(self, key: str, locked_until: float, violations: int) -> None:
        payload = json.dumps({"locked_until": locked_until, "violations": violations})
        self._client.set(f"rl:lock:{key}", payload, ex=90000)

    def clear_lock(self, key: str, reset_violations: bool = True) -> None:
        if reset_violations:
            self._client.delete(f"rl:lock:{key}")
        else:
            existing = self.get_lock(key)
            if existing:
                self.set_lock(key, 0.0, existing[1])

    def get_violations(self, key: str) -> int:
        existing = self.get_lock(key)
        return existing[1] if existing else 0

    def is_trusted_owner_ip(self, email_key: str, ip: str) -> bool:
        val = self._client.get(f"rl:trust:{email_key}:{ip}")
        return bool(val and float(val) > self.now())

    def add_trusted_owner_ip(self, email_key: str, ip: str, ttl_seconds: int) -> None:
        self._client.set(
            f"rl:trust:{email_key}:{ip}", str(self.now() + ttl_seconds), ex=ttl_seconds
        )

    def mark_owner_notified(self, email_key: str, lock_until: float) -> bool:
        rkey = f"rl:notif:{email_key}"
        prev = self._client.get(rkey)
        if prev and abs(float(prev) - lock_until) < 1.0:
            return False
        self._client.set(rkey, str(lock_until), ex=90000)
        return True


def create_rate_limit_store(
    storage_url: str, clock: Callable[[], float] | None = None
) -> RateLimitStore:
    normalized = (storage_url or "memory://").strip()
    if normalized.startswith(("redis://", "rediss://")):
        return RedisRateLimitStore(normalized, clock=clock)
    if normalized.startswith("sqlite:///"):
        raw_path = normalized[len("sqlite:///") :]
        return SqliteRateLimitStore(raw_path, clock=clock)
    return InMemoryRateLimitStore(clock=clock)


def _is_trusted_proxy(
    ip_str: str, trusted_networks: list[ipaddress._BaseNetwork], exact_entries: list[str]
) -> bool:
    if ip_str in exact_entries:
        return True
    try:
        ip_obj = ipaddress.ip_address(ip_str)
    except ValueError:
        return False
    return any(ip_obj in net for net in trusted_networks)


def extract_client_ip(request: Request, trusted_proxies: list[str]) -> str:
    """Returns real client IP; ignores X-Forwarded-For unless peer is a trusted proxy."""
    peer_host = request.client.host if request.client and request.client.host else "127.0.0.1"
    networks: list[ipaddress._BaseNetwork] = []
    exact_entries: list[str] = []
    for entry in trusted_proxies:
        cleaned = entry.strip()
        if not cleaned:
            continue
        try:
            networks.append(ipaddress.ip_network(cleaned, strict=False))
        except ValueError:
            exact_entries.append(cleaned)

    if not _is_trusted_proxy(peer_host, networks, exact_entries):
        return peer_host

    xff = request.headers.get("x-forwarded-for", "")
    if xff:
        hops = [part.strip() for part in xff.split(",") if part.strip()]
        for hop in reversed(hops):
            if not _is_trusted_proxy(hop, networks, exact_entries):
                return hop
        if hops:
            return hops[0]

    x_real_ip = request.headers.get("x-real-ip", "").strip()
    if x_real_ip:
        return x_real_ip

    return peer_host


@dataclass
class AuthPrecheckResult:
    allowed: bool
    retry_after_seconds: int = 0
    reason: str = "ok"
    headers: dict[str, str] | None = None
    captcha_required: bool = False
    prior_failures: int = 0
    is_trusted_owner_context: bool = False


class AuthRateLimiter:
    """Enforces moving-window traffic caps, independent failed-attempt lockouts, and escalation."""

    def __init__(self, store: RateLimitStore, settings: Settings) -> None:
        self.store = store
        self.settings = settings

    @staticmethod
    def normalize_email(email: str) -> str:
        return email.strip().lower()

    def _rate_headers(self, decision: RateLimitDecision) -> dict[str, str]:
        hdrs = {
            "X-RateLimit-Limit": str(decision.limit),
            "X-RateLimit-Remaining": str(decision.remaining),
            "X-RateLimit-Reset": str(decision.reset_epoch),
        }
        if decision.retry_after_seconds > 0:
            hdrs["Retry-After"] = str(decision.retry_after_seconds)
        return hdrs

    def check_global_ip(self, ip: str) -> RateLimitDecision:
        return self.store.check_and_add_event(
            f"global:ip:{ip}", 60, self.settings.RATE_LIMIT_GLOBAL_IP_PER_MINUTE
        )

    def check_tier_limit(self, tier: str, key_subject: str) -> RateLimitDecision:
        tier_map: dict[str, tuple[int, int]] = {
            "read": (self.settings.RATE_LIMIT_READ_USER_PER_MINUTE, 60),
            "write": (self.settings.RATE_LIMIT_WRITE_USER_PER_MINUTE, 60),
            "export": (self.settings.RATE_LIMIT_EXPORT_USER_PER_MINUTE, 60),
            "auth_refresh": (self.settings.AUTH_REFRESH_USER_PER_MINUTE, 60),
            "auth_change_pw": (self.settings.AUTH_CHANGE_PW_USER_PER_MINUTE, 60),
            "auth_owner_reset": (self.settings.AUTH_OWNER_RESET_PER_HOUR, 3600),
            "auth_forgot_ip": (self.settings.AUTH_FORGOT_IP_PER_HOUR, 3600),
            "auth_forgot_email": (self.settings.AUTH_FORGOT_EMAIL_PER_HOUR, 3600),
        }
        limit, window = tier_map.get(
            tier, (self.settings.RATE_LIMIT_WRITE_USER_PER_MINUTE, 60)
        )
        return self.store.check_and_add_event(f"tier:{tier}:{key_subject}", window, limit)

    def precheck_login(
        self,
        ip: str,
        email: str,
        has_valid_trusted_device_cookie: bool = False,
    ) -> AuthPrecheckResult:
        email_key = self.normalize_email(email)
        now = self.store.now()

        # 1. Check active locks FIRST so locked clients get the exact lock Retry-After
        ip_lock = self.store.get_lock(f"fail:ip:{ip}")
        pair_lock = self.store.get_lock(f"fail:pair:{email_key}:{ip}")
        acct_lock = self.store.get_lock(f"fail:acct:{email_key}")

        ip_retry = max(int(ip_lock[0] - now) + 1, 0) if ip_lock and ip_lock[0] > now else 0
        pair_retry = (
            max(int(pair_lock[0] - now) + 1, 0) if pair_lock and pair_lock[0] > now else 0
        )
        acct_retry = (
            max(int(acct_lock[0] - now) + 1, 0) if acct_lock and acct_lock[0] > now else 0
        )

        # Even a trusted device cannot bypass an IP block or pair block targeting this specific IP/device
        if ip_retry > 0 or pair_retry > 0:
            retry = max(ip_retry, pair_retry)
            return AuthPrecheckResult(
                allowed=False,
                retry_after_seconds=retry,
                reason="ip_locked" if ip_retry >= pair_retry else "pair_locked",
                headers={
                    "Retry-After": str(retry),
                    "X-RateLimit-Limit": str(self.settings.AUTH_MAX_FAILS_IP),
                    "X-RateLimit-Remaining": "0",
                    "X-RateLimit-Reset": str(int(now + retry)),
                },
            )

        trusted_owner_context = has_valid_trusted_device_cookie or self.store.is_trusted_owner_ip(
            email_key, ip
        )
        if acct_retry > 0 and not trusted_owner_context:
            return AuthPrecheckResult(
                allowed=False,
                retry_after_seconds=acct_retry,
                reason="account_locked",
                headers={
                    "Retry-After": str(acct_retry),
                    "X-RateLimit-Limit": str(self.settings.AUTH_MAX_FAILS_ACCOUNT),
                    "X-RateLimit-Remaining": "0",
                    "X-RateLimit-Reset": str(int(now + acct_retry)),
                },
            )

        # 2. Check general login IP caps regardless of success (5/min and 20/hour per IP)
        cap_1m = self.store.check_and_add_event(
            f"login:cap1m:{ip}", 60, self.settings.AUTH_LOGIN_IP_PER_MINUTE
        )
        if not cap_1m.allowed:
            return AuthPrecheckResult(
                allowed=False,
                retry_after_seconds=cap_1m.retry_after_seconds,
                reason="ip_rate_limit",
                headers=self._rate_headers(cap_1m),
            )

        cap_1h = self.store.check_and_add_event(
            f"login:cap1h:{ip}", 3600, self.settings.AUTH_LOGIN_IP_PER_HOUR
        )
        if not cap_1h.allowed:
            return AuthPrecheckResult(
                allowed=False,
                retry_after_seconds=cap_1h.retry_after_seconds,
                reason="ip_hourly_limit",
                headers=self._rate_headers(cap_1h),
            )

        prior_ip = self.store.count_events(f"fail:ip:{ip}", self.settings.AUTH_FAIL_WINDOW_SECONDS)
        prior_pair = self.store.count_events(
            f"fail:pair:{email_key}:{ip}", self.settings.AUTH_FAIL_WINDOW_SECONDS
        )
        prior_acct = self.store.count_events(
            f"fail:acct:{email_key}", self.settings.AUTH_FAIL_WINDOW_SECONDS
        )
        max_prior = max(prior_ip, prior_pair, prior_acct)
        remaining = max(self.settings.AUTH_MAX_FAILS_ACCOUNT - max_prior, 0)
        reset_epoch = int(now + self.settings.AUTH_FAIL_WINDOW_SECONDS)

        captcha_needed = (
            self.settings.CAPTCHA_ENABLED
            and max_prior >= self.settings.CAPTCHA_REQUIRED_AFTER_FAILS
        )

        return AuthPrecheckResult(
            allowed=True,
            retry_after_seconds=0,
            reason="ok",
            headers={
                "X-RateLimit-Limit": str(self.settings.AUTH_MAX_FAILS_ACCOUNT),
                "X-RateLimit-Remaining": str(remaining),
                "X-RateLimit-Reset": str(reset_epoch),
            },
            captcha_required=captcha_needed,
            prior_failures=max_prior,
            is_trusted_owner_context=trusted_owner_context,
        )

    def is_account_locked(self, email: str) -> int:
        email_key = self.normalize_email(email)
        lock = self.store.get_lock(f"fail:acct:{email_key}")
        now = self.store.now()
        if lock and lock[0] > now:
            return max(int(lock[0] - now) + 1, 1)
        return 0

    def _apply_escalation(self, key: str, count: int, threshold: int) -> tuple[bool, int, float]:
        if count < threshold:
            return False, 0, 0.0
        now = self.store.now()
        violations = self.store.get_violations(key)
        schedule = self.settings.AUTH_LOCKOUT_ESCALATION_SECONDS
        duration = schedule[min(violations, len(schedule) - 1)]
        locked_until = now + duration
        self.store.set_lock(key, locked_until, violations + 1)
        # Clear event bucket after triggering lock so next violation after unlock needs threshold fresh fails
        self.store.clear_key(key)
        return True, duration, locked_until

    def record_failure(self, ip: str, email: str) -> dict[str, object]:
        email_key = self.normalize_email(email)
        win = self.settings.AUTH_FAIL_WINDOW_SECONDS

        c_ip = self.store.add_event(f"fail:ip:{ip}", win)
        c_pair = self.store.add_event(f"fail:pair:{email_key}:{ip}", win)
        c_acct = self.store.add_event(f"fail:acct:{email_key}", win)

        ip_locked, ip_dur, _ = self._apply_escalation(
            f"fail:ip:{ip}", c_ip, self.settings.AUTH_MAX_FAILS_IP
        )
        pair_locked, pair_dur, _ = self._apply_escalation(
            f"fail:pair:{email_key}:{ip}", c_pair, self.settings.AUTH_MAX_FAILS_PAIR
        )
        acct_locked, acct_dur, acct_until = self._apply_escalation(
            f"fail:acct:{email_key}", c_acct, self.settings.AUTH_MAX_FAILS_ACCOUNT
        )

        return {
            "ip_failures": c_ip,
            "pair_failures": c_pair,
            "account_failures": c_acct,
            "ip_locked": ip_locked,
            "pair_locked": pair_locked,
            "account_locked": acct_locked,
            "lock_duration": max(ip_dur, pair_dur, acct_dur),
            "account_lock_until": acct_until,
        }

    def record_success(self, ip: str, email: str, role: str | None = None) -> None:
        email_key = self.normalize_email(email)
        for prefix_key in (
            f"fail:ip:{ip}",
            f"fail:acct:{email_key}",
            f"fail:pair:{email_key}:{ip}",
        ):
            self.store.clear_key(prefix_key)
            self.store.clear_lock(prefix_key, reset_violations=True)

        if role == "owner":
            self.store.add_trusted_owner_ip(
                email_key, ip, self.settings.DEVICE_COOKIE_TTL_SECONDS
            )

    def unlock_account_or_ip(
        self, email: str | None = None, ip: str | None = None
    ) -> dict[str, int]:
        cleared = 0
        if email:
            email_key = self.normalize_email(email)
            self.store.clear_key(f"fail:acct:{email_key}")
            self.store.clear_lock(f"fail:acct:{email_key}", reset_violations=True)
            cleared += 1
        if ip:
            self.store.clear_key(f"fail:ip:{ip}")
            self.store.clear_lock(f"fail:ip:{ip}", reset_violations=True)
            self.store.clear_key(f"login:cap1m:{ip}")
            self.store.clear_key(f"login:cap1h:{ip}")
            cleared += 1
        if email and ip:
            email_key = self.normalize_email(email)
            self.store.clear_key(f"fail:pair:{email_key}:{ip}")
            self.store.clear_lock(
                f"fail:pair:{email_key}:{ip}", reset_violations=True
            )
            cleared += 1
        elif email:
            email_key = self.normalize_email(email)
            cleared += self.store.clear_prefix(f"fail:pair:{email_key}:")
        return {"cleared": cleared}

    def progressive_delay_seconds(self, prior_failures: int) -> float:
        threshold = self.settings.AUTH_SLOWDOWN_AFTER_FAILS
        if prior_failures < threshold:
            return 0.0
        delays = self.settings.AUTH_SLOWDOWN_DELAYS_SECONDS
        idx = min(prior_failures - threshold, len(delays) - 1)
        return float(delays[idx])
