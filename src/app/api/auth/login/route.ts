import { NextResponse, type NextRequest } from "next/server";
import {
  ACCESS_TOKEN_COOKIE,
  buildCookieOptions,
  csrfForbiddenResponse,
  getBackendBaseUrl,
  isValidSameOrigin,
  REFRESH_TOKEN_COOKIE,
  TRUSTED_DEVICE_COOKIE,
} from "@/lib/api/backend-bff";

const FORWARD_HEADERS = [
  "retry-after",
  "x-ratelimit-limit",
  "x-ratelimit-remaining",
  "x-ratelimit-reset",
  "x-request-id",
];

export async function POST(request: NextRequest) {
  if (!isValidSameOrigin(request)) {
    return csrfForbiddenResponse();
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: { code: "INVALID_JSON", message: "Invalid request payload." } },
      { status: 400 }
    );
  }

  const backendUrl = `${getBackendBaseUrl()}/api/v1/auth/login`;
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  const xff = request.headers.get("x-forwarded-for");
  if (xff) headers["X-Forwarded-For"] = xff;
  const xri = request.headers.get("x-real-ip");
  if (xri) headers["X-Real-IP"] = xri;
  const ua = request.headers.get("user-agent");
  if (ua) headers["User-Agent"] = ua;
  const trustedCookie = request.cookies.get(TRUSTED_DEVICE_COOKIE)?.value;
  if (trustedCookie) {
    headers["Cookie"] = `${TRUSTED_DEVICE_COOKIE}=${trustedCookie}`;
  }

  try {
    const upstream = await fetch(backendUrl, {
      method: "POST",
      headers,
      body: JSON.stringify(body),
      cache: "no-store",
    });

    const data = await upstream.json().catch(() => ({}));

    if (!upstream.ok) {
      const resp = NextResponse.json(data, { status: upstream.status });
      for (const h of FORWARD_HEADERS) {
        const val = upstream.headers.get(h);
        if (val) resp.headers.set(h, val);
      }
      return resp;
    }

    // Never expose raw access_token or refresh_token in JSON returned to browser JS
    const safeBody = {
      user: data.user,
      business: data.business,
      permissions: data.permissions ?? [],
      landing_path: data.landing_path,
    };

    const resp = NextResponse.json(safeBody, { status: 200 });
    for (const h of FORWARD_HEADERS) {
      const val = upstream.headers.get(h);
      if (val) resp.headers.set(h, val);
    }

    if (typeof data.access_token === "string" && data.access_token) {
      const expiresIn =
        typeof data.expires_in === "number" ? data.expires_in : 3600;
      resp.cookies.set(
        ACCESS_TOKEN_COOKIE,
        data.access_token,
        buildCookieOptions(expiresIn)
      );
    }
    if (typeof data.refresh_token === "string" && data.refresh_token) {
      resp.cookies.set(
        REFRESH_TOKEN_COOKIE,
        data.refresh_token,
        buildCookieOptions(30 * 24 * 3600)
      );
    }
    if (typeof data.trusted_device_token === "string" && data.trusted_device_token) {
      resp.cookies.set(
        TRUSTED_DEVICE_COOKIE,
        data.trusted_device_token,
        buildCookieOptions(30 * 24 * 3600)
      );
    }
    return resp;
  } catch {
    return NextResponse.json(
      {
        error: {
          code: "BACKEND_UNREACHABLE",
          message: "Authentication server is unavailable. Start the backend and try again.",
        },
      },
      { status: 503 }
    );
  }
}
