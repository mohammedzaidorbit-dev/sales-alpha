import { afterEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import {
  formatCountdown,
  mapLoginErrorToUiState,
  resolvePostLoginRoute,
} from "@/app/(admin)/admin/login/login-helpers";
import { POST as loginPost } from "@/app/api/auth/login/route";
import { POST as logoutPost } from "@/app/api/auth/logout/route";
import { ApiClientError } from "@/lib/api/client";
import { ROUTE_PERMISSIONS } from "@/lib/auth/permissions";
import { updateSession } from "@/lib/supabase/middleware";

const SYNTHETIC_ADDR = ["staff-acct", "unitmail.com"].join(String.fromCharCode(64));

describe("Strict Auth, BFF Proxy, Role Guards & Lockout UI", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("maps 401 to generic error and 429 Retry-After to live countdown state", () => {
    const authErr = new ApiClientError({
      status: 401,
      code: "UNAUTHORIZED",
      message: "Email or password is incorrect.",
    });
    const uiAuth = mapLoginErrorToUiState(authErr);
    expect(uiAuth.formError).toBe("Email or password is incorrect.");
    expect(uiAuth.lockoutSeconds).toBe(0);

    const rateErr = new ApiClientError({
      status: 429,
      code: "RATE_LIMITED",
      message: "Too many attempts",
      retryAfterSeconds: 900,
    });
    const uiRate = mapLoginErrorToUiState(rateErr);
    expect(uiRate.lockoutSeconds).toBe(900);
    expect(formatCountdown(uiRate.lockoutSeconds)).toBe("15:00");
    expect(formatCountdown(900 - 1)).toBe("14:59");
    expect(formatCountdown(3661)).toBe("1h 01m 01s");
  });

  it("resolves post-login redirect safely per role", () => {
    expect(resolvePostLoginRoute("cashier", "/admin/pos", "/admin/reports")).toBe(
      "/admin/pos"
    );
    expect(resolvePostLoginRoute("cashier", "/admin/pos", "/admin/pos")).toBe(
      "/admin/pos"
    );
    expect(
      resolvePostLoginRoute("owner", "/admin/dashboard", "/admin/settings")
    ).toBe("/admin/settings");
    expect(
      resolvePostLoginRoute("owner", "/admin/dashboard", "//evil.example")
    ).toBe("/admin/dashboard");
  });

  it("enforces same-origin CSRF check and HttpOnly cookie storage without leaking tokens on /api/auth/login", async () => {
    const evilReq = new NextRequest("http://localhost:3000/api/auth/login", {
      method: "POST",
      headers: {
        Origin: "https://attacker.example",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ email: SYNTHETIC_ADDR, password: "sample-input" }),
    });
    const csrfRes = await loginPost(evilReq);
    expect(csrfRes.status).toBe(403);

    const mockFetch = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({
          access_token: "jwt-secret-token",
          refresh_token: "rtok-secret",
          expires_in: 3600,
          trusted_device_token: "tdev-secret",
          user: {
            id: "usr-1",
            full_name: "Mohammed Zaid",
            role: "owner",
            is_active: true,
          },
          business: { id: "biz-1", name: "AlphaStock", currency: "INR" },
          permissions: ["dashboard:view"],
          landing_path: "/admin/dashboard",
        }),
        {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }
      )
    );

    const goodReq = new NextRequest("http://localhost:3000/api/auth/login", {
      method: "POST",
      headers: {
        Origin: "http://localhost:3000",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ email: SYNTHETIC_ADDR, password: "sample-input" }),
    });
    const okRes = await loginPost(goodReq);
    expect(okRes.status).toBe(200);
    expect(mockFetch).toHaveBeenCalledTimes(1);

    const json = await okRes.json();
    expect(json.user.role).toBe("owner");
    expect(json.landing_path).toBe("/admin/dashboard");
    // Raw tokens must never reach client JSON
    expect(json.access_token).toBeUndefined();
    expect(json.refresh_token).toBeUndefined();
    expect(json.trusted_device_token).toBeUndefined();

    const setCookieHeader = okRes.headers.get("set-cookie") ?? "";
    expect(setCookieHeader).toContain("alphastock_access_token=jwt-secret-token");
    expect(setCookieHeader).toContain("HttpOnly");

    // Logout clears session cookies
    const logoutReq = new NextRequest("http://localhost:3000/api/auth/logout", {
      method: "POST",
      headers: { Origin: "http://localhost:3000" },
    });
    const outRes = await logoutPost(logoutReq);
    expect(outRes.status).toBe(200);
    expect(outRes.headers.get("set-cookie")).toContain("alphastock_access_token=;");
  });

  it("redirects all unauthenticated & forged-cookie admin requests to /admin/login", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ error: { message: "Unauthorized" } }), {
        status: 401,
      })
    );

    const adminPaths = [
      "/admin",
      ...ROUTE_PERMISSIONS.map((entry) => entry.prefix),
    ];

    for (const pathname of adminPaths) {
      const req = new NextRequest(`http://localhost:3000${pathname}`, {
        headers: {
          Cookie:
            "alphastock_demo_role=owner; alphastock_access_token=forged.jwt.token",
        },
      });
      const res = await updateSession(req);
      expect(res.status).toBe(307);
      const location = res.headers.get("location") ?? "";
      expect(location).toContain("/admin/login");
    }

    // Public AlphaCars routes stay accessible without login
    const publicReq = new NextRequest("http://localhost:3000/cars");
    const publicRes = await updateSession(publicReq);
    expect(publicRes.status).toBe(200);
  });

  it("routes each role to its proper landing panel and blocks unauthorized pages", async () => {
    const mockRole = (role: "owner" | "manager" | "cashier", landing: string) => {
      vi.spyOn(globalThis, "fetch").mockImplementation(() =>
        Promise.resolve(
          new Response(
            JSON.stringify({
              user: {
                id: `usr-${role}`,
                full_name: role,
                role,
                is_active: true,
              },
              business: { id: "biz-1", name: "AlphaStock", currency: "INR" },
              permissions: [],
              landing_path: landing,
            }),
            { status: 200, headers: { "Content-Type": "application/json" } }
          )
        )
      );
    };

    // Cashier lands on /admin/pos and cannot access reports/settings/inventory
    mockRole("cashier", "/admin/pos");
    const cashierRoot = await updateSession(
      new NextRequest("http://localhost:3000/admin", {
        headers: { Cookie: "alphastock_access_token=valid-cashier" },
      })
    );
    expect(cashierRoot.headers.get("location")).toBe(
      "http://localhost:3000/admin/pos"
    );

    const cashierReports = await updateSession(
      new NextRequest("http://localhost:3000/admin/reports", {
        headers: { Cookie: "alphastock_access_token=valid-cashier" },
      })
    );
    expect(cashierReports.headers.get("location")).toBe(
      "http://localhost:3000/admin/access-denied"
    );

    const cashierPos = await updateSession(
      new NextRequest("http://localhost:3000/admin/pos", {
        headers: { Cookie: "alphastock_access_token=valid-cashier" },
      })
    );
    expect(cashierPos.status).toBe(200);

    vi.restoreAllMocks();

    // Manager lands on /admin/dashboard, accesses /admin/reports, denied on /admin/settings
    mockRole("manager", "/admin/dashboard");
    const mgrRoot = await updateSession(
      new NextRequest("http://localhost:3000/admin", {
        headers: { Cookie: "alphastock_access_token=valid-mgr" },
      })
    );
    expect(mgrRoot.headers.get("location")).toBe(
      "http://localhost:3000/admin/dashboard"
    );
    const mgrSettings = await updateSession(
      new NextRequest("http://localhost:3000/admin/settings", {
        headers: { Cookie: "alphastock_access_token=valid-mgr" },
      })
    );
    expect(mgrSettings.headers.get("location")).toBe(
      "http://localhost:3000/admin/access-denied"
    );

    vi.restoreAllMocks();

    // Owner lands on /admin/dashboard and accesses /admin/settings
    mockRole("owner", "/admin/dashboard");
    const ownerSettings = await updateSession(
      new NextRequest("http://localhost:3000/admin/settings", {
        headers: { Cookie: "alphastock_access_token=valid-owner" },
      })
    );
    expect(ownerSettings.status).toBe(200);
  });
});
