import { NextResponse, type NextRequest } from "next/server";
import {
  ACCESS_TOKEN_COOKIE,
  buildCookieOptions,
  csrfForbiddenResponse,
  getBackendBaseUrl,
  isValidSameOrigin,
  RECOVERY_TOKEN_COOKIE,
} from "@/lib/api/backend-bff";

export async function POST(request: NextRequest) {
  if (!isValidSameOrigin(request)) {
    return csrfForbiddenResponse();
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json(
      { error: { code: "INVALID_JSON", message: "Invalid request payload." } },
      { status: 400 }
    );
  }

  const token =
    request.cookies.get(RECOVERY_TOKEN_COOKIE)?.value ||
    request.cookies.get(ACCESS_TOKEN_COOKIE)?.value ||
    "";

  if (!token) {
    return NextResponse.json(
      {
        error: {
          code: "UNAUTHORIZED",
          message: "Recovery session expired. Please request a new reset link.",
        },
      },
      { status: 401 }
    );
  }

  try {
    const upstream = await fetch(`${getBackendBaseUrl()}/api/v1/auth/reset-password`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        access_token: token,
        new_password: body.new_password,
      }),
      cache: "no-store",
    });
    const data = await upstream.json().catch(() => ({}));
    const resp = NextResponse.json(data, { status: upstream.status });
    if (upstream.ok) {
      resp.cookies.set(RECOVERY_TOKEN_COOKIE, "", buildCookieOptions(0));
    }
    return resp;
  } catch {
    return NextResponse.json(
      {
        error: {
          code: "BACKEND_UNREACHABLE",
          message: "Unable to update password right now.",
        },
      },
      { status: 503 }
    );
  }
}
