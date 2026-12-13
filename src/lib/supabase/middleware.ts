import { NextResponse, type NextRequest } from "next/server";
import {
  ACCESS_TOKEN_COOKIE,
  buildCookieOptions,
  clearAuthSessionCookies,
  getBackendBaseUrl,
  REFRESH_TOKEN_COOKIE,
} from "@/lib/api/backend-bff";
import type { SessionMePayload } from "@/lib/api/client";
import { canAccessRoute, getRoleLandingPath } from "@/lib/auth/permissions";
import { ADMIN_BASE, adminPath } from "@/lib/constants";

const PROTECTED_PREFIXES = [
  adminPath("/dashboard"),
  adminPath("/products"),
  adminPath("/categories"),
  adminPath("/inventory"),
  adminPath("/purchases"),
  adminPath("/pos"),
  adminPath("/sales"),
  adminPath("/customers"),
  adminPath("/suppliers"),
  adminPath("/reports"),
  adminPath("/notifications"),
  adminPath("/settings"),
  adminPath("/access-denied"),
];

const AUTH_PAGES = [
  adminPath("/login"),
  adminPath("/forgot-password"),
];

function matchesPrefix(pathname: string, prefixes: string[]): boolean {
  return prefixes.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

async function resolveBackendSession(request: NextRequest): Promise<{
  me: SessionMePayload | null;
  refreshedTokens?: {
    access_token: string;
    refresh_token: string;
    expires_in: number;
  };
}> {
  const accessToken = request.cookies.get(ACCESS_TOKEN_COOKIE)?.value;
  const refreshToken = request.cookies.get(REFRESH_TOKEN_COOKIE)?.value;
  const baseUrl = getBackendBaseUrl();

  if (accessToken) {
    try {
      const resp = await fetch(`${baseUrl}/api/v1/me`, {
        method: "GET",
        headers: { Authorization: `Bearer ${accessToken}` },
        cache: "no-store",
      });
      if (resp.ok) {
        const me = (await resp.json()) as SessionMePayload;
        if (me?.user?.id && me.user.is_active) {
          return { me };
        }
        return { me: null };
      }
      if (resp.status !== 401) {
        return { me: null };
      }
    } catch {
      return { me: null };
    }
  }

  if (refreshToken) {
    try {
      const refreshResp = await fetch(`${baseUrl}/api/v1/auth/refresh`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refresh_token: refreshToken }),
        cache: "no-store",
      });
      if (refreshResp.ok) {
        const data = await refreshResp.json();
        return {
          me: {
            user: data.user,
            business: data.business,
            permissions: data.permissions ?? [],
            landing_path: data.landing_path,
          },
          refreshedTokens: {
            access_token: data.access_token,
            refresh_token: data.refresh_token,
            expires_in: typeof data.expires_in === "number" ? data.expires_in : 3600,
          },
        };
      }
    } catch {
      return { me: null };
    }
  }

  return { me: null };
}

export async function updateSession(request: NextRequest) {
  const response = NextResponse.next({ request });
  const { pathname } = request.nextUrl;

  const isAdminPath =
    pathname === ADMIN_BASE || pathname.startsWith(`${ADMIN_BASE}/`);

  // Leave public AlphaCars website routes & non-admin API routes untouched
  if (!isAdminPath) {
    return response;
  }

  const isAdminRoot = pathname === ADMIN_BASE;
  const isRegisterBlocked =
    pathname === adminPath("/register") ||
    pathname.startsWith(`${adminPath("/register")}/`);
  const isProtected = matchesPrefix(pathname, PROTECTED_PREFIXES);
  const isAuthPage = matchesPrefix(pathname, AUTH_PAGES);
  const isRedirectAuthPage = pathname === adminPath("/login");
  const isOnboarding =
    pathname === adminPath("/onboarding") ||
    pathname.startsWith(`${adminPath("/onboarding")}/`);
  const isResetPassword = pathname === adminPath("/reset-password");

  // Disable public self-registration in all environments
  if (isRegisterBlocked) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = adminPath("/login");
    loginUrl.search = "";
    return NextResponse.redirect(loginUrl);
  }

  const { me, refreshedTokens } = await resolveBackendSession(request);

  if (refreshedTokens) {
    response.cookies.set(
      ACCESS_TOKEN_COOKIE,
      refreshedTokens.access_token,
      buildCookieOptions(refreshedTokens.expires_in)
    );
    response.cookies.set(
      REFRESH_TOKEN_COOKIE,
      refreshedTokens.refresh_token,
      buildCookieOptions(30 * 24 * 3600)
    );
  }

  if (!me) {
    if (isProtected || isOnboarding || isAdminRoot) {
      const loginUrl = request.nextUrl.clone();
      loginUrl.pathname = adminPath("/login");
      if (isProtected) {
        loginUrl.searchParams.set("redirectTo", pathname);
      }
      const redirectResp = NextResponse.redirect(loginUrl);
      clearAuthSessionCookies(redirectResp);
      return redirectResp;
    }
    return response;
  }

  const hasBusiness = Boolean(me.business?.id);

  if (!hasBusiness) {
    if (
      isOnboarding ||
      isResetPassword ||
      (!isProtected && !isAdminRoot && !isAuthPage)
    ) {
      return response;
    }
    const onboardingUrl = request.nextUrl.clone();
    onboardingUrl.pathname = adminPath("/onboarding");
    return NextResponse.redirect(onboardingUrl);
  }

  const roleLanding = getRoleLandingPath(me.user.role);

  if (isAdminRoot || isRedirectAuthPage || isOnboarding) {
    const landingUrl = request.nextUrl.clone();
    landingUrl.pathname = roleLanding;
    landingUrl.search = "";
    const redirectResp = NextResponse.redirect(landingUrl);
    if (refreshedTokens) {
      redirectResp.cookies.set(
        ACCESS_TOKEN_COOKIE,
        refreshedTokens.access_token,
        buildCookieOptions(refreshedTokens.expires_in)
      );
      redirectResp.cookies.set(
        REFRESH_TOKEN_COOKIE,
        refreshedTokens.refresh_token,
        buildCookieOptions(30 * 24 * 3600)
      );
    }
    return redirectResp;
  }

  // Enforce role-based route permissions on the server before rendering any admin route
  if (!canAccessRoute(me.user.role, pathname)) {
    const deniedUrl = request.nextUrl.clone();
    deniedUrl.pathname = adminPath("/access-denied");
    deniedUrl.search = "";
    return NextResponse.redirect(deniedUrl);
  }

  return response;
}
