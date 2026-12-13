"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import {
  ACCESS_TOKEN_COOKIE,
  getBackendBaseUrl,
  REFRESH_TOKEN_COOKIE,
} from "@/lib/api/backend-bff";
import { adminPath } from "@/lib/constants";
import {
  onboardingSchema,
  type OnboardingInput,
} from "@/lib/validations/auth";

export async function signOutAction() {
  const cookieStore = await cookies();
  cookieStore.delete(ACCESS_TOKEN_COOKIE);
  cookieStore.delete(REFRESH_TOKEN_COOKIE);
  try {
    await fetch(`${getBackendBaseUrl()}/api/v1/auth/logout`, {
      method: "POST",
      cache: "no-store",
    });
  } catch {
    // Ignore unreachable backend during sign out
  }
  revalidatePath("/", "layout");
  redirect(adminPath("/login"));
}

export async function completeOnboardingAction(
  input: OnboardingInput
): Promise<{ ok: boolean; error?: string; businessId?: string }> {
  const parsed = onboardingSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid onboarding details.",
    };
  }

  const cookieStore = await cookies();
  const token = cookieStore.get(ACCESS_TOKEN_COOKIE)?.value;
  if (!token) {
    return {
      ok: false,
      error: "Your session has expired. Please sign in again.",
    };
  }

  try {
    const resp = await fetch(`${getBackendBaseUrl()}/api/v1/auth/onboarding`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        business_name: parsed.data.businessName,
        owner_name: parsed.data.ownerName,
        phone: parsed.data.phone,
        currency: parsed.data.currency,
      }),
      cache: "no-store",
    });

    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      return {
        ok: false,
        error:
          data?.error?.message || "Could not create business workspace.",
      };
    }

    revalidatePath("/", "layout");
    return { ok: true, businessId: data.business_id };
  } catch {
    return {
      ok: false,
      error: "Unable to connect to authentication server.",
    };
  }
}
