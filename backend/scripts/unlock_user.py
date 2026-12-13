from __future__ import annotations

import argparse
import sys
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.core.config import Settings, get_settings
from app.core.logging import mask_email
from app.core.rate_limiter import AuthRateLimiter, RateLimitStore, create_rate_limit_store


def clear_locks(
    *,
    email: str | None = None,
    ip: str | None = None,
    store: RateLimitStore | None = None,
    settings: Settings | None = None,
) -> int:
    cfg = settings or get_settings()
    rl_store = store or create_rate_limit_store(cfg.RATE_LIMIT_STORAGE_URL)
    limiter = AuthRateLimiter(store=rl_store, settings=cfg)
    result = limiter.unlock_account_or_ip(email=email, ip=ip)
    return int(result["cleared"])


def main() -> int:
    parser = argparse.ArgumentParser(description="Unlock a locked AlphaStock user account or IP.")
    parser.add_argument("--email", help="Account email to unlock", default=None)
    parser.add_argument("--ip", help="Client IP address to unblock", default=None)
    args = parser.parse_args()

    email = args.email
    if not email and not args.ip:
        email = input("Enter account email to unlock (or blank): ").strip() or None

    cleared = clear_locks(email=email, ip=args.ip)
    target_desc = []
    if email:
        target_desc.append(f"account={mask_email(email)}")
    if args.ip:
        target_desc.append(f"ip={args.ip}")
    print(f"Cleared locks ({cleared} bucket(s)) for {', '.join(target_desc) or 'target'}.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
