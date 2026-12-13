import { NextResponse, type NextRequest } from "next/server";
import {
  csrfForbiddenResponse,
  getBackendBaseUrl,
  isValidSameOrigin,
} from "@/lib/api/backend-bff";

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

  try {
    const upstream = await fetch(`${getBackendBaseUrl()}/api/v1/auth/forgot-password`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(request.headers.get("x-forwarded-for")
          ? { "X-Forwarded-For": request.headers.get("x-forwarded-for")! }
          : {}),
        ...(request.headers.get("user-agent")
          ? { "User-Agent": request.headers.get("user-agent")! }
          : {}),
      },
      body: JSON.stringify(body),
      cache: "no-store",
    });

    const data = await upstream.json().catch(() => ({}));
    const resp = NextResponse.json(data, { status: upstream.status });
    const retry = upstream.headers.get("retry-after");
    if (retry) resp.headers.set("Retry-After", retry);
    return resp;
  } catch {
    return NextResponse.json(
      {
        error: {
          code: "BACKEND_UNREACHABLE",
          message: "Unable to process password reset request right now.",
        },
      },
      { status: 503 }
    );
  }
}
