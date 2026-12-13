from __future__ import annotations

import time
import uuid
from typing import Any

from fastapi import FastAPI, HTTPException, Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from starlette.middleware.base import BaseHTTPMiddleware

from app.core.config import Settings, get_settings
from app.core.logging import api_logger
from app.core.rate_limiter import extract_client_ip
from app.routers import audit_logs, auth, health, users


class SecurityMiddleware(BaseHTTPMiddleware):
    """Enforces body size caps, security headers, request IDs, and PII-safe logging."""

    def __init__(self, app: Any, settings: Settings) -> None:
        super().__init__(app)
        self._settings = settings

    async def dispatch(self, request: Request, call_next: Any) -> Any:
        request_id = request.headers.get("x-request-id") or str(uuid.uuid4())
        request.state.request_id = request_id
        start_ts = time.perf_counter()

        content_length = request.headers.get("content-length")
        if content_length and content_length.isdigit():
            if int(content_length) > self._settings.MAX_JSON_BODY_BYTES:
                return JSONResponse(
                    status_code=status.HTTP_413_CONTENT_TOO_LARGE,
                    content={
                        "error": {
                            "code": "PAYLOAD_TOO_LARGE",
                            "message": "Request body exceeds maximum allowed size.",
                            "request_id": request_id,
                        }
                    },
                )

        body = await request.body()
        if len(body) > self._settings.MAX_JSON_BODY_BYTES:
            return JSONResponse(
                status_code=status.HTTP_413_CONTENT_TOO_LARGE,
                content={
                    "error": {
                        "code": "PAYLOAD_TOO_LARGE",
                        "message": "Request body exceeds maximum allowed size.",
                        "request_id": request_id,
                    }
                },
            )

        response = await call_next(request)
        latency_ms = round((time.perf_counter() - start_ts) * 1000.0, 2)

        response.headers["X-Request-ID"] = request_id
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["Cache-Control"] = "no-store"
        response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
        if self._settings.is_production:
            response.headers["Strict-Transport-Security"] = (
                "max-age=63072000; includeSubDomains; preload"
            )
        if "server" in response.headers:
            del response.headers["server"]

        client_ip = extract_client_ip(request, self._settings.TRUSTED_PROXIES)
        api_logger.info(
            "API request processed",
            extra={
                "request_id": request_id,
                "user_id": getattr(request.state, "user_id", None),
                "route": request.url.path,
                "method": request.method,
                "status": response.status_code,
                "latency_ms": latency_ms,
                "client_ip": client_ip,
            },
        )
        return response


def create_app(custom_settings: Settings | None = None) -> FastAPI:
    settings = custom_settings or get_settings()

    app = FastAPI(
        title=settings.APP_NAME,
        version="0.1.0",
        docs_url=None if settings.is_production else "/docs",
        redoc_url=None if settings.is_production else "/redoc",
        openapi_url=None if settings.is_production else "/openapi.json",
    )

    if custom_settings is not None:
        app.dependency_overrides[get_settings] = lambda: settings

    app.add_middleware(SecurityMiddleware, settings=settings)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.CORS_ORIGINS,
        allow_credentials=True,
        allow_methods=["GET", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"],
        allow_headers=[
            "Authorization",
            "Content-Type",
            "Idempotency-Key",
            "X-Request-ID",
        ],
    )

    @app.exception_handler(HTTPException)
    async def http_exception_handler(request: Request, exc: HTTPException) -> JSONResponse:
        request_id = getattr(request.state, "request_id", str(uuid.uuid4()))
        code = f"HTTP_{exc.status_code}"
        retry_after: int | None = None
        if isinstance(exc.detail, dict):
            message = str(exc.detail.get("message") or "Request failed.")
            retry_after = exc.detail.get("retry_after_seconds")
            if exc.status_code == 429:
                code = "RATE_LIMITED"
        else:
            message = str(exc.detail)
            if exc.status_code == 401:
                code = "UNAUTHORIZED"
            elif exc.status_code == 403:
                code = "FORBIDDEN"
            elif exc.status_code == 429:
                code = "RATE_LIMITED"

        headers = dict(exc.headers or {})
        headers["X-Request-ID"] = request_id
        headers["X-Content-Type-Options"] = "nosniff"
        headers["Cache-Control"] = "no-store"

        return JSONResponse(
            status_code=exc.status_code,
            headers=headers,
            content={
                "error": {
                    "code": code,
                    "message": message,
                    "request_id": request_id,
                    "retry_after_seconds": retry_after,
                }
            },
        )

    @app.exception_handler(RequestValidationError)
    async def validation_exception_handler(
        request: Request, exc: RequestValidationError
    ) -> JSONResponse:
        request_id = getattr(request.state, "request_id", str(uuid.uuid4()))
        field_errors: dict[str, str] = {}
        for err in exc.errors():
            loc = ".".join(str(part) for part in err.get("loc", []) if part != "body")
            if loc:
                field_errors[loc] = str(err.get("msg", "Invalid value"))
        return JSONResponse(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            headers={"X-Request-ID": request_id},
            content={
                "error": {
                    "code": "VALIDATION_ERROR",
                    "message": "Invalid input data.",
                    "request_id": request_id,
                    "details": field_errors,
                }
            },
        )

    @app.exception_handler(Exception)
    async def unhandled_exception_handler(
        request: Request, exc: Exception
    ) -> JSONResponse:
        request_id = getattr(request.state, "request_id", str(uuid.uuid4()))
        api_logger.error(
            "Unhandled API exception",
            extra={
                "request_id": request_id,
                "route": request.url.path,
                "method": request.method,
                "status": 500,
                "meta": {"exception_type": type(exc).__name__},
            },
        )
        return JSONResponse(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            headers={"X-Request-ID": request_id},
            content={
                "error": {
                    "code": "INTERNAL_ERROR",
                    "message": "An unexpected error occurred.",
                    "request_id": request_id,
                }
            },
        )

    app.include_router(health.router)
    app.include_router(auth.router)
    app.include_router(users.router)
    app.include_router(audit_logs.router)
    return app


app = create_app()
