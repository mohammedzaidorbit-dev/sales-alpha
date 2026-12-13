import { NextResponse, type NextRequest } from "next/server";

export const ACCESS_TOKEN_COOKIE = "alphastock_access_token";
export const REFRESH_TOKEN_COOKIE = "alphastock_refresh_token";
export const TRUSTED_DEVICE_COOKIE = "alphastock_trusted_device";
export const RECOVERY_TOKEN_COOKIE = "alphastock_recovery_token";

export function getBackendBaseUrl(): string {
  return (
    process.env.BACKEND_INTERNAL_URL?.trim() || "http://127.0.0.1:8000"
  ).replace(/\/+$/, "");
}

export function buildCookieOptions(maxAgeSeconds?: number) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    ...(maxAgeSeconds !== undefined ? { maxAge: maxAgeSeconds } : {}),
  };
}

/**
 * Verifies same-origin CSRF protection on cookie-authenticated or state-changing BFF routes.
 */
export function isValidSameOrigin(request: NextRequest): boolean {
  const origin = request.headers.get("origin");
  const expectedOrigin = request.nextUrl.origin;

  if (origin) {
    if (origin === expectedOrigin) return true;
    // Allow localhost <-> 127.0.0.1 local port match on identical port
    try {
      const incomingUrl = new URL(origin);
      const targetUrl = new URL(expectedOrigin);
      const localHosts = new Set(["localhost", "127.0.0.1"]);
      if (
        incomingUrl.port === targetUrl.port &&
        localHosts.has(incomingUrl.hostname) &&
        localHosts.has(targetUrl.hostname)
      ) {
        return true;
      }
    } catch {
      return false;
    }
    return false;
  }

  const referer = request.headers.get("referer");
  if (referer) {
    try {
      return new URL(referer).origin === expectedOrigin;
    } catch {
      return false;
    }
  }

  // Reject browser POST/PATCH/DELETE lacking Origin or Referer
  return false;
}

export function csrfForbiddenResponse() {
  return NextResponse.json(
    {
      error: {
        code: "CSRF_FORBIDDEN",
        message: "Invalid request origin.",
      },
    },
    { status: 403 }
  );
}

export function clearAuthSessionCookies(response: NextResponse) {
  const expiredOpts = buildCookieOptions(0);
  response.cookies.set(ACCESS_TOKEN_COOKIE, "", expiredOpts);
  response.cookies.set(REFRESH_TOKEN_COOKIE, "", expiredOpts);
  response.cookies.set(RECOVERY_TOKEN_COOKIE, "", expiredOpts);
}
