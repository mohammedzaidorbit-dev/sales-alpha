import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import type { User } from "@supabase/supabase-js";
import {
  ACCESS_TOKEN_COOKIE,
  getBackendBaseUrl,
} from "@/lib/api/backend-bff";
import type { SessionMePayload } from "@/lib/api/client";
import { getSupabaseEnv } from "@/lib/supabase/env";
import type {
  BusinessRow,
  Database,
  ProfileRow,
} from "@/types/database";

export async function createClient() {
  const { url, anonKey, isConfigured } = getSupabaseEnv();
  if (!isConfigured) {
    return null;
  }

  const cookieStore = await cookies();

  return createServerClient<Database>(url, anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, options);
          });
        } catch {
          // Ignored in Server Components; proxy handles session refresh.
        }
      },
    },
  });
}

export interface AuthenticatedContext {
  user: User | null;
  profile: ProfileRow | null;
  business: BusinessRow | null;
  isConfigured: boolean;
  isDemoMode: boolean;
}

/**
 * Fetches the authenticated user strictly from the FastAPI backend session cookie.
 * Never falls back to Demo Mode, cookies, or localStorage.
 */
export async function getCurrentUserWithProfile(): Promise<AuthenticatedContext> {
  const cookieStore = await cookies();
  const accessToken = cookieStore.get(ACCESS_TOKEN_COOKIE)?.value;

  if (!accessToken) {
    return {
      user: null,
      profile: null,
      business: null,
      isConfigured: true,
      isDemoMode: false,
    };
  }

  try {
    const resp = await fetch(`${getBackendBaseUrl()}/api/v1/me`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
      cache: "no-store",
    });

    if (!resp.ok) {
      return {
        user: null,
        profile: null,
        business: null,
        isConfigured: true,
        isDemoMode: false,
      };
    }

    const me = (await resp.json()) as SessionMePayload;
    if (!me?.user?.id || !me.user.is_active) {
      return {
        user: null,
        profile: null,
        business: null,
        isConfigured: true,
        isDemoMode: false,
      };
    }

    const nowIso = new Date().toISOString();
    const user = {
      id: me.user.id,
      email: "",
      app_metadata: { provider: "supabase" },
      user_metadata: { full_name: me.user.full_name },
      aud: "authenticated",
      created_at: nowIso,
    } as unknown as User;

    const profile: ProfileRow = {
      id: me.user.id,
      business_id: me.business?.id ?? null,
      full_name: me.user.full_name,
      phone: null,
      role: me.user.role,
      created_at: nowIso,
      updated_at: nowIso,
    };

    const business: BusinessRow | null = me.business
      ? {
          id: me.business.id,
          owner_id: me.user.role === "owner" ? me.user.id : "",
          name: me.business.name,
          owner_name: null,
          phone: null,
          email: null,
          address: null,
          gst_number: null,
          logo_url: null,
          currency: me.business.currency || "INR",
          created_at: nowIso,
          updated_at: nowIso,
        }
      : null;

    return {
      user,
      profile,
      business,
      isConfigured: true,
      isDemoMode: false,
    };
  } catch {
    return {
      user: null,
      profile: null,
      business: null,
      isConfigured: true,
      isDemoMode: false,
    };
  }
}
