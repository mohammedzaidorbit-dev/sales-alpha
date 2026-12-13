import { redirect } from "next/navigation";
import { adminPath } from "@/lib/constants";
import { NextResponse } from "next/server";
import {
  getCurrentUserWithProfile,
  type AuthenticatedContext,
} from "@/lib/supabase/server";
import {
  can,
  type PermissionAction,
  type Resource,
} from "@/lib/auth/permissions";
import type { BusinessRow, ProfileRow, UserRole } from "@/types/database";
import type { User } from "@supabase/supabase-js";

export interface VerifiedSession {
  user: User;
  profile: ProfileRow & { business_id: string };
  business: BusinessRow;
  role: UserRole;
  isDemoMode: boolean;
}

/**
 * Server-side authentication check for Server Components and Server Actions.
 * Redirects unauthenticated users to /login and incomplete profiles to /onboarding.
 */
export async function requireAuthenticatedWorkspace(): Promise<VerifiedSession> {
  const ctx: AuthenticatedContext = await getCurrentUserWithProfile();

  if (!ctx.user) {
    redirect(adminPath("/login"));
  }

  if (!ctx.profile?.business_id || !ctx.business) {
    redirect(adminPath("/onboarding"));
  }

  return {
    user: ctx.user,
    profile: ctx.profile as ProfileRow & { business_id: string },
    business: ctx.business,
    role: ctx.profile.role,
    isDemoMode: ctx.isDemoMode,
  };
}

/**
 * Server-side RBAC check for Server Components.
 * Returns { allowed, session } without redirecting so callers can render <AccessDenied />.
 */
export async function checkServerPermission(
  action: PermissionAction,
  resource: Resource
): Promise<{ allowed: boolean; session: VerifiedSession }> {
  const session = await requireAuthenticatedWorkspace();
  return {
    allowed: can(session.role, action, resource),
    session,
  };
}

/**
 * Server-side RBAC guard for API Route Handlers.
 * Always verifies Supabase user + profile role from the database; returns 401/403 JSON on failure.
 */
export async function requireApiPermission(
  action: PermissionAction,
  resource: Resource
): Promise<
  | { ok: true; session: VerifiedSession }
  | { ok: false; response: NextResponse }
> {
  const ctx = await getCurrentUserWithProfile();

  if (!ctx.user) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Authentication required." },
        { status: 401 }
      ),
    };
  }

  if (!ctx.profile?.business_id || !ctx.business) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Business onboarding required." },
        { status: 403 }
      ),
    };
  }

  if (!can(ctx.profile.role, action, resource)) {
    return {
      ok: false,
      response: NextResponse.json(
        {
          error: `Forbidden: role '${ctx.profile.role}' cannot ${action} ${resource}.`,
        },
        { status: 403 }
      ),
    };
  }

  return {
    ok: true,
    session: {
      user: ctx.user,
      profile: ctx.profile as ProfileRow & { business_id: string },
      business: ctx.business,
      role: ctx.profile.role,
      isDemoMode: ctx.isDemoMode,
    },
  };
}

/**
 * Server-side RBAC guard for Server Actions.
 * Throws or returns an error object when the authenticated user lacks permission.
 */
export async function assertServerActionPermission(
  action: PermissionAction,
  resource: Resource
): Promise<VerifiedSession> {
  const ctx = await getCurrentUserWithProfile();

  if (!ctx.user) {
    throw new Error("Unauthorized: please sign in.");
  }

  if (!ctx.profile?.business_id || !ctx.business) {
    throw new Error("Forbidden: complete business onboarding first.");
  }

  if (!can(ctx.profile.role, action, resource)) {
    throw new Error(
      `Forbidden: '${ctx.profile.role}' role does not have permission to ${action} ${resource}.`
    );
  }

  return {
    user: ctx.user,
    profile: ctx.profile as ProfileRow & { business_id: string },
    business: ctx.business,
    role: ctx.profile.role,
    isDemoMode: ctx.isDemoMode,
  };
}
