import { ApiClientError } from "@/lib/api/client";
import { canAccessRoute } from "@/lib/auth/permissions";
import { adminPath } from "@/lib/constants";
import type { UserRole } from "@/types/database";

export function formatCountdown(totalSeconds: number): string {
  const hrs = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;
  if (hrs > 0) {
    return `${hrs}h ${String(mins).padStart(2, "0")}m ${String(secs).padStart(2, "0")}s`;
  }
  if (mins > 0) {
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }
  return `${secs}s`;
}

export function resolvePostLoginRoute(
  role: UserRole,
  landingPath: string,
  redirectTo: string | null
): string {
  if (
    redirectTo &&
    redirectTo.startsWith(`${adminPath()}/`) &&
    !redirectTo.startsWith("//") &&
    canAccessRoute(role, redirectTo)
  ) {
    return redirectTo;
  }
  return landingPath;
}

export interface LoginErrorUiOutcome {
  lockoutSeconds: number;
  captchaRequired: boolean;
  formError: string;
}

export function mapLoginErrorToUiState(err: unknown): LoginErrorUiOutcome {
  if (err instanceof ApiClientError) {
    if (err.status === 429) {
      const retry = Math.max(err.retryAfterSeconds ?? 60, 1);
      return {
        lockoutSeconds: retry,
        captchaRequired: false,
        formError:
          "Too many attempts. Please wait until the timer ends before trying again.",
      };
    }
    if (err.status === 403 && err.message.toLowerCase().includes("challenge")) {
      return {
        lockoutSeconds: 0,
        captchaRequired: true,
        formError: err.message,
      };
    }
    if (err.status === 401) {
      return {
        lockoutSeconds: 0,
        captchaRequired: false,
        formError: "Email or password is incorrect.",
      };
    }
    return {
      lockoutSeconds: 0,
      captchaRequired: false,
      formError: err.message,
    };
  }
  return {
    lockoutSeconds: 0,
    captchaRequired: false,
    formError: "Unable to reach authentication server. Please try again.",
  };
}
