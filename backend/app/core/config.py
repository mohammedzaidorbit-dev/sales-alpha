from __future__ import annotations

import secrets
from functools import lru_cache
from typing import Literal

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Centralized configuration for AlphaStock API, RBAC, and rate limiting."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=False,
    )

    ENV: Literal["development", "test", "production"] = "development"
    APP_NAME: str = "AlphaStock API"
    API_V1_PREFIX: str = "/api/v1"
    DATA_MODE: Literal["demo", "api"] = "demo"

    # CORS & Network Security
    CORS_ORIGINS: list[str] = Field(default_factory=lambda: ["http://localhost:3000"])
    TRUSTED_PROXIES: list[str] = Field(default_factory=lambda: ["127.0.0.1", "::1"])
    MAX_JSON_BODY_BYTES: int = 1_048_576  # 1 MB JSON cap
    REQUEST_TIMEOUT_SECONDS: float = 10.0

    # Supabase Configuration (Secrets stay strictly on backend)
    SUPABASE_URL: str = ""
    SUPABASE_ANON_KEY: str = ""
    SUPABASE_SERVICE_ROLE_KEY: str = ""
    SUPABASE_JWT_SECRET: str = ""
    SUPABASE_JWT_AUDIENCE: str = "authenticated"
    ALLOWED_JWT_ALGORITHMS: tuple[str, ...] = ("HS256", "RS256", "ES256")
    JWKS_CACHE_TTL_SECONDS: int = 300

    # Signed trusted-device cookie (owner lockout protection)
    DEVICE_COOKIE_SECRET: str = Field(
        default_factory=lambda: secrets.token_urlsafe(32)
    )
    DEVICE_COOKIE_NAME: str = "alphastock_trusted_device"
    DEVICE_COOKIE_TTL_SECONDS: int = 30 * 24 * 3600

    # Pluggable Rate Limiter Storage (memory://, sqlite:///..., or redis://...)
    RATE_LIMIT_STORAGE_URL: str = "sqlite:///./.ratelimit.sqlite3"

    # Global & General Traffic Caps
    RATE_LIMIT_GLOBAL_IP_PER_MINUTE: int = 600
    RATE_LIMIT_READ_USER_PER_MINUTE: int = 120
    RATE_LIMIT_WRITE_USER_PER_MINUTE: int = 60
    RATE_LIMIT_EXPORT_USER_PER_MINUTE: int = 5
    MAX_PAGE_SIZE: int = 100

    # Strict Auth & Failed Login Lockout Policy
    AUTH_LOGIN_IP_PER_MINUTE: int = 5
    AUTH_LOGIN_IP_PER_HOUR: int = 20
    AUTH_FAIL_WINDOW_SECONDS: int = 900  # 15 minutes moving window
    AUTH_MAX_FAILS_IP: int = 5
    AUTH_MAX_FAILS_ACCOUNT: int = 5
    AUTH_MAX_FAILS_PAIR: int = 5
    # Escalating lock durations: 15m -> 30m -> 1h -> 24h
    AUTH_LOCKOUT_ESCALATION_SECONDS: tuple[int, ...] = (900, 1800, 3600, 86400)

    # Progressive slow-down after 3 failures: 1s, 2s, 4s
    AUTH_SLOWDOWN_AFTER_FAILS: int = 3
    AUTH_SLOWDOWN_DELAYS_SECONDS: tuple[float, ...] = (1.0, 2.0, 4.0)

    # Constant-time floor for login responses (300-500ms + jitter)
    AUTH_MIN_RESPONSE_MS: int = 350
    AUTH_RESPONSE_JITTER_MS: int = 100

    # Related Auth Endpoint Limits
    AUTH_FORGOT_EMAIL_PER_HOUR: int = 3
    AUTH_FORGOT_IP_PER_HOUR: int = 10
    AUTH_REFRESH_USER_PER_MINUTE: int = 10
    AUTH_CHANGE_PW_USER_PER_MINUTE: int = 10
    AUTH_OWNER_RESET_PER_HOUR: int = 10

    # Optional provider-agnostic CAPTCHA hook (disabled locally by default)
    CAPTCHA_ENABLED: bool = False
    CAPTCHA_PROVIDER: str = ""
    CAPTCHA_SECRET_KEY: str = ""
    CAPTCHA_REQUIRED_AFTER_FAILS: int = 3

    # Optional CLI-provision / seed env fields (never committed with real values)
    SEED_BUSINESS_NAME: str = "AlphaStock"

    @field_validator("CORS_ORIGINS", "TRUSTED_PROXIES", mode="before")
    @classmethod
    def _split_csv_or_list(cls, value: object) -> list[str]:
        if isinstance(value, str):
            return [item.strip() for item in value.split(",") if item.strip()]
        if isinstance(value, list):
            return [str(item).strip() for item in value if str(item).strip()]
        return []

    @property
    def is_production(self) -> bool:
        return self.ENV == "production"

    @property
    def supabase_issuer(self) -> str:
        base = self.SUPABASE_URL.rstrip("/")
        return f"{base}/auth/v1" if base else ""

    @property
    def supabase_jwks_url(self) -> str:
        base = self.SUPABASE_URL.rstrip("/")
        return f"{base}/auth/v1/.well-known/jwks.json" if base else ""


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return Settings()
