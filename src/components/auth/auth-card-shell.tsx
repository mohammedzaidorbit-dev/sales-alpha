import * as React from "react";
import { adminPath, APP_BRAND } from "@/lib/constants";
import { Logo } from "@/components/shared/logo";
import { Card, CardContent } from "@/components/ui";

interface AuthCardShellProps {
  title: string;
  subtitle: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  isConfigured?: boolean;
}

export function AuthCardShell({
  title,
  subtitle,
  children,
  footer,
}: AuthCardShellProps) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 py-10 dark:bg-slate-950">
      <div className="w-full max-w-md space-y-6">
        <div className="flex flex-col items-center text-center">
          <Logo size="lg" showTagline href={adminPath("/login")} />
          <h1 className="mt-5 text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            {title}
          </h1>
          <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
            {subtitle}
          </p>
        </div>

        <Card className="shadow-md">
          <CardContent className="p-6 sm:p-7">{children}</CardContent>
        </Card>

        {footer && (
          <div className="text-center text-sm text-slate-600 dark:text-slate-400">
            {footer}
          </div>
        )}

        <p className="text-center text-xs text-slate-400">
          {APP_BRAND.name} · {APP_BRAND.tagline}
        </p>
      </div>
    </div>
  );
}
