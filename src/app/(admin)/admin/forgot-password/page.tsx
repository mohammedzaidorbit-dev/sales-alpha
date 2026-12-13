"use client";

import * as React from "react";
import Link from "next/link";
import toast from "react-hot-toast";
import { AlertCircle, ArrowLeft, CheckCircle2, Clock, Mail, Send } from "lucide-react";
import { ApiClientError, apiRequest } from "@/lib/api/client";
import { adminPath } from "@/lib/constants";
import { forgotPasswordSchema } from "@/lib/validations/auth";
import { AuthCardShell } from "@/components/auth/auth-card-shell";
import { Button, Input } from "@/components/ui";

export default function ForgotPasswordPage() {
  const [email, setEmail] = React.useState("");
  const [fieldError, setFieldError] = React.useState<string | undefined>();
  const [formError, setFormError] = React.useState<string | null>(null);
  const [retrySeconds, setRetrySeconds] = React.useState(0);
  const [submitted, setSubmitted] = React.useState(false);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  React.useEffect(() => {
    if (retrySeconds <= 0) return;
    const timer = window.setInterval(() => {
      setRetrySeconds((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [retrySeconds]);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (retrySeconds > 0) return;

    setFieldError(undefined);
    setFormError(null);

    const parsed = forgotPasswordSchema.safeParse({ email });
    if (!parsed.success) {
      setFieldError(parsed.error.issues[0]?.message);
      return;
    }

    setIsSubmitting(true);
    try {
      await apiRequest<{ message: string }>("/api/auth/forgot-password", {
        method: "POST",
        body: JSON.stringify({ email: parsed.data.email }),
      });

      setSubmitted(true);
      toast.success("Password reset instructions sent.");
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 429) {
        const retry = Math.max(err.retryAfterSeconds ?? 60, 1);
        setRetrySeconds(retry);
        setFormError(
          `Too many reset requests. Please wait ${retry} seconds before trying again.`
        );
        return;
      }
      setFormError(
        err instanceof Error
          ? err.message
          : "Unable to send password reset email."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthCardShell
      title="Reset your password"
      subtitle="Enter your work email and we will send a recovery link."
      footer={
        <Link
          href={adminPath("/login")}
          className="inline-flex items-center gap-1.5 font-semibold text-indigo-600 hover:text-indigo-700 dark:text-indigo-400"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Sign In
        </Link>
      }
    >
      {submitted ? (
        <div className="space-y-4 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400">
            <CheckCircle2 className="h-6 w-6" />
          </div>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            If an account exists for that email address, password reset
            instructions have been sent.
          </p>
          <Button
            variant="outline"
            className="w-full"
            onClick={() => setSubmitted(false)}
          >
            Send another request
          </Button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          {retrySeconds > 0 && (
            <div
              role="status"
              className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs font-medium text-amber-900 dark:border-amber-900 dark:bg-amber-950/50 dark:text-amber-200"
            >
              <Clock className="mt-0.5 h-4 w-4 shrink-0" />
              <span>Please wait {retrySeconds}s before trying again.</span>
            </div>
          )}

          {formError && retrySeconds === 0 && (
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
            error={fieldError}
            leftIcon={<Mail className="h-4 w-4" />}
            required
          />

          <Button
            type="submit"
            size="lg"
            className="w-full"
            disabled={retrySeconds > 0 || isSubmitting}
            isLoading={isSubmitting}
            rightIcon={<Send className="h-4 w-4" />}
          >
            {retrySeconds > 0 ? `Wait ${retrySeconds}s` : "Send Reset Link"}
          </Button>
        </form>
      )}
    </AuthCardShell>
  );
}
