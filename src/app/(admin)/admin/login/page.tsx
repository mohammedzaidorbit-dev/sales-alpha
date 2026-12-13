"use client";

import * as React from "react";
import { Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import toast from "react-hot-toast";
import {
  AlertCircle,
  Clock,
  Eye,
  EyeOff,
  Lock,
  LogIn,
  Mail,
  ShieldAlert,
} from "lucide-react";
import { apiRequest } from "@/lib/api/client";
import { adminPath, APP_BRAND } from "@/lib/constants";
import {
  formatCountdown,
  mapLoginErrorToUiState,
  resolvePostLoginRoute,
} from "@/app/(admin)/admin/login/login-helpers";
import { loginSchema } from "@/lib/validations/auth";
import { AuthCardShell } from "@/components/auth/auth-card-shell";
import { Button, Input, LoadingSkeleton } from "@/components/ui";
import type { UserRole } from "@/types/database";

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectTo = searchParams.get("redirectTo");
  const authError = searchParams.get("error");

  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [captchaToken, setCaptchaToken] = React.useState("");
  const [captchaRequired, setCaptchaRequired] = React.useState(false);
  const [showPassword, setShowPassword] = React.useState(false);
  const [fieldErrors, setFieldErrors] = React.useState<{
    email?: string;
    password?: string;
  }>({});
  const [formError, setFormError] = React.useState<string | null>(
    authError === "auth_callback_failed"
      ? "Authentication link expired or invalid. Please sign in again."
      : null
  );
  const [lockoutSeconds, setLockoutSeconds] = React.useState(0);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  React.useEffect(() => {
    if (lockoutSeconds <= 0) return;
    const timer = window.setInterval(() => {
      setLockoutSeconds((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [lockoutSeconds]);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (lockoutSeconds > 0) return;

    setFormError(null);
    setFieldErrors({});

    const parsed = loginSchema.safeParse({ email, password });
    if (!parsed.success) {
      const nextErrors: { email?: string; password?: string } = {};
      for (const issue of parsed.error.issues) {
        if (issue.path[0] === "email") nextErrors.email = issue.message;
        if (issue.path[0] === "password") nextErrors.password = issue.message;
      }
      setFieldErrors(nextErrors);
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await apiRequest<{
        user: { id: string; full_name: string; role: UserRole };
        landing_path: string;
      }>("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({
          email: parsed.data.email,
          password: parsed.data.password,
          ...(captchaRequired && captchaToken
            ? { captcha_token: captchaToken }
            : {}),
        }),
      });

      toast.success(`Signed in to ${APP_BRAND.name}`);
      const target = resolvePostLoginRoute(
        result.user.role,
        result.landing_path,
        redirectTo
      );
      router.push(target);
      router.refresh();
    } catch (err) {
      const outcome = mapLoginErrorToUiState(err);
      if (outcome.lockoutSeconds > 0) {
        setLockoutSeconds(outcome.lockoutSeconds);
      }
      if (outcome.captchaRequired) {
        setCaptchaRequired(true);
      }
      setFormError(outcome.formError);
    } finally {
      setIsSubmitting(false);
    }
  };

  const isLocked = lockoutSeconds > 0;

  return (
    <AuthCardShell
      title={`Sign in to ${APP_BRAND.name}`}
      subtitle="Access your inventory, POS billing, and sales analytics workspace."
      footer={
        <span className="text-xs text-slate-500 dark:text-slate-400">
          Authorized staff workspace &middot; Account access managed by store owner
        </span>
      }
    >
      <div className="space-y-5">
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          {isLocked && (
            <div
              role="status"
              aria-live="polite"
              className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs font-medium text-amber-900 dark:border-amber-900/70 dark:bg-amber-950/50 dark:text-amber-200"
            >
              <Clock className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
              <div>
                <p className="font-semibold">Login temporarily paused</p>
                <p className="mt-0.5">
                  Try again in{" "}
                  <span data-testid="lockout-countdown" className="font-bold tabular-nums">
                    {formatCountdown(lockoutSeconds)}
                  </span>
                  .
                </p>
              </div>
            </div>
          )}

          {formError && !isLocked && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-700 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-300"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          <Input
            label="Work Email"
            type="email"
            autoComplete="email"
            placeholder="Enter your work email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            error={fieldErrors.email}
            leftIcon={<Mail className="h-4 w-4" />}
            required
          />

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label
                htmlFor="login-password"
                className="block text-sm font-medium text-slate-700 dark:text-slate-200"
              >
                Password
              </label>
              <Link
                href={adminPath("/forgot-password")}
                className="text-xs font-medium text-indigo-600 hover:text-indigo-700 dark:text-indigo-400"
              >
                Forgot password?
              </Link>
            </div>
            <Input
              id="login-password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              placeholder="Enter your password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              error={fieldErrors.password}
              leftIcon={<Lock className="h-4 w-4" />}
              rightElement={
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="rounded p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              }
              required
            />
          </div>

          {captchaRequired && (
            <Input
              label="Security Verification Token"
              type="text"
              placeholder="Enter verification challenge token"
              value={captchaToken}
              onChange={(e) => setCaptchaToken(e.target.value)}
              leftIcon={<ShieldAlert className="h-4 w-4" />}
              required
            />
          )}

          <Button
            type="submit"
            size="lg"
            variant="primary"
            className="w-full"
            disabled={isLocked || isSubmitting}
            isLoading={isSubmitting}
            leftIcon={<LogIn className="h-4 w-4" />}
          >
            {isLocked
              ? `Try again in ${formatCountdown(lockoutSeconds)}`
              : "Sign In"}
          </Button>
        </form>
      </div>
    </AuthCardShell>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4 dark:bg-slate-950">
          <LoadingSkeleton className="h-115 w-full max-w-md rounded-2xl" />
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}
