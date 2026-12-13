import { NextResponse, type NextRequest } from "next/server";
import {
  clearAuthSessionCookies,
  csrfForbiddenResponse,
  getBackendBaseUrl,
  isValidSameOrigin,
} from "@/lib/api/backend-bff";

export async function POST(request: NextRequest) {
  if (!isValidSameOrigin(request)) {
    return csrfForbiddenResponse();
  }

  try {
    await fetch(`${getBackendBaseUrl()}/api/v1/auth/logout`, {
      method: "POST",
      cache: "no-store",
    });
  } catch {
    // Even if backend is unreachable, always clear session cookies
  }

  const resp = NextResponse.json({ message: "Signed out." }, { status: 200 });
  clearAuthSessionCookies(resp);
  return resp;
}
