"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import {
  AlertCircle,
  ArrowRight,
  Building2,
  LogOut,
  Phone,
  User,
} from "lucide-react";
import { adminPath,  APP_BRAND   } from "@/lib/constants";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { onboardingSchema, type OnboardingInput } from "@/lib/validations/auth";
import { completeOnboardingAction, signOutAction } from "@/app/actions/auth";
import { AuthCardShell } from "@/components/auth/auth-card-shell";
import { Button, Input, Select } from "@/components/ui";

type FieldErrors = Partial<Record<keyof OnboardingInput, string>>;

export default function OnboardingPage() {
  const router = useRouter();
  const { isConfigured } = getSupabaseEnv();

  const [businessName, setBusinessName] = React.useState("");
  const [ownerName, setOwnerName] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [currency, setCurrency] =
    React.useState<OnboardingInput["currency"]>("INR");
  const [fieldErrors, setFieldErrors] = React.useState<FieldErrors>({});
  const [formError, setFormError] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setFormError(null);
    setFieldErrors({});

    const parsed = onboardingSchema.safeParse({
      businessName,
      ownerName,
      phone,
      currency,
    });

    if (!parsed.success) {
      const nextErrors: FieldErrors = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] as keyof OnboardingInput;
        if (key && !nextErrors[key]) {
          nextErrors[key] = issue.message;
        }
      }
      setFieldErrors(nextErrors);
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await completeOnboardingAction(parsed.data);
      if (!result.ok) {
        setFormError(result.error ?? "Failed to complete business setup.");
        toast.error(result.error ?? "Failed to complete business setup.");
        return;
      }

      toast.success(`${APP_BRAND.name} workspace created!`);
      router.push(adminPath("/dashboard"));
      router.refresh();
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Could not complete onboarding.";
      setFormError(message);
      toast.error(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthCardShell
      title="Complete Your Business Setup"
      subtitle={`Create your ${APP_BRAND.name} store profile to unlock your dashboard.`}
      isConfigured={isConfigured}
      footer={
        <form action={signOutAction}>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign out and switch account
          </button>
        </form>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {formError && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-700 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-300"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{formError}</span>
          </div>
        )}

        <Input
          label="Business Name"
          placeholder="e.g. Metro Retail Mart"
          value={businessName}
          onChange={(e) => setBusinessName(e.target.value)}
          error={fieldErrors.businessName}
          leftIcon={<Building2 className="h-4 w-4" />}
          required
        />

        <Input
          label="Owner Full Name"
          placeholder="e.g. Priya Sharma"
          value={ownerName}
          onChange={(e) => setOwnerName(e.target.value)}
          error={fieldErrors.ownerName}
          leftIcon={<User className="h-4 w-4" />}
          required
        />

        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Business Phone"
            type="tel"
            placeholder="+91 98765 43210"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            error={fieldErrors.phone}
            leftIcon={<Phone className="h-4 w-4" />}
            required
          />

          <Select
            label="Default Currency"
            value={currency}
            onChange={(e) =>
              setCurrency(e.target.value as OnboardingInput["currency"])
            }
            error={fieldErrors.currency}
            options={[
              { label: "INR (₹)", value: "INR" },
              { label: "USD ($)", value: "USD" },
              { label: "EUR (€)", value: "EUR" },
              { label: "GBP (£)", value: "GBP" },
            ]}
          />
        </div>

        <Button
          type="submit"
          size="lg"
          className="w-full"
          isLoading={isSubmitting}
          rightIcon={<ArrowRight className="h-4 w-4" />}
        >
          Launch AlphaStock Workspace
        </Button>
      </form>
    </AuthCardShell>
  );
}
