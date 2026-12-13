from __future__ import annotations

import json
import logging
import sys
from datetime import datetime, timezone
from typing import Any

SENSITIVE_KEYS = frozenset(
    {
        "password",
        "current_password",
        "new_password",
        "confirm_password",
        "token",
        "access_token",
        "refresh_token",
        "authorization",
        "cookie",
        "set-cookie",
        "secret",
        "service_role_key",
        "supabase_service_role_key",
        "jwt_secret",
        "trusted_device_token",
        "captcha_secret_key",
    }
)


def mask_email(email: str | None) -> str:
    """Masks an email address for safe logging/auditing (e.g. z***@gmail.com)."""
    if not email:
        return "***"
    cleaned = email.strip().lower()
    if "@" not in cleaned:
        return "***"
    local, domain = cleaned.split("@", 1)
    if not local or not domain:
        return "***"
    return f"{local[0]}***@{domain}"


def redact_value(key: str, value: Any) -> Any:
    lowered = key.lower()
    if lowered in SENSITIVE_KEYS or any(
        tok in lowered for tok in ("password", "secret", "token", "service_role")
    ):
        return "[REDACTED]"
    if "email" in lowered and isinstance(value, str):
        return mask_email(value)
    if isinstance(value, dict):
        return redact_dict(value)
    if isinstance(value, list):
        return [redact_value(key, item) for item in value]
    return value


def redact_dict(data: dict[str, Any]) -> dict[str, Any]:
    return {k: redact_value(k, v) for k, v in data.items()}


class SafeJsonFormatter(logging.Formatter):
    """Formats structured JSON logs without ever emitting secrets or full PII."""

    def format(self, record: logging.LogRecord) -> str:
        payload: dict[str, Any] = {
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "level": record.levelname,
            "logger": record.name,
            "message": record.getMessage(),
        }
        for attr in ("request_id", "user_id", "route", "method", "status", "latency_ms", "client_ip"):
            val = getattr(record, attr, None)
            if val is not None:
                payload[attr] = val
        extra_meta = getattr(record, "meta", None)
        if isinstance(extra_meta, dict):
            payload["meta"] = redact_dict(extra_meta)
        return json.dumps(payload, ensure_ascii=True, default=str)


def configure_logging(level: int = logging.INFO) -> logging.Logger:
    logger = logging.getLogger("alphastock.api")
    if not logger.handlers:
        handler = logging.StreamHandler(sys.stdout)
        handler.setFormatter(SafeJsonFormatter())
        logger.addHandler(handler)
    logger.setLevel(level)
    logger.propagate = False
    return logger


api_logger = configure_logging()
