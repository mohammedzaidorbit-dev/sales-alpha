import { NextResponse, type NextRequest } from "next/server";
import { buildCookieOptions, RECOVERY_TOKEN_COOKIE } from "@/lib/api/backend-bff";
import { ADMIN_BASE, adminPath } from "@/lib/constants";
import { createClient } from "@/lib/supabase/server";
import { getSupabaseEnv } from "@/lib/supabase/env";

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const nextParam = searchParams.get("next") ?? adminPath("/reset-password");

  // Prevent open-redirect attacks by allowing only internal /admin paths.
  const safeNext =
    nextParam.startsWith(`${ADMIN_BASE}/`) && !nextParam.startsWith("//")
      ? nextParam
      : adminPath("/reset-password");

  if (!getSupabaseEnv().isConfigured) {
    return NextResponse.redirect(
      `${origin}${adminPath("/login")}?error=auth_callback_failed`
    );
  }

  if (code) {
    const supabase = await createClient();
    if (supabase) {
      const { data, error } = await supabase.auth.exchangeCodeForSession(code);
      if (!error && data?.session?.access_token) {
        const resp = NextResponse.redirect(`${origin}${safeNext}`);
        resp.cookies.set(
          RECOVERY_TOKEN_COOKIE,
          data.session.access_token,
          buildCookieOptions(900)
        );
        return resp;
      }
    }
  }

  return NextResponse.redirect(
    `${origin}${adminPath("/login")}?error=auth_callback_failed`
  );
}
