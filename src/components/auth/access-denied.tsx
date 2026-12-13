import Link from "next/link";
import { adminPath } from "@/lib/constants";
import { ArrowLeft, ShieldAlert } from "lucide-react";
import { Badge, Card, CardContent } from "@/components/ui";
import { ROLE_LABELS } from "@/lib/auth/permissions";
import type { UserRole } from "@/types/database";

interface AccessDeniedProps {
  role?: UserRole | null;
  section?: string;
  message?: string;
}

export function AccessDenied({
  role,
  section,
  message,
}: AccessDeniedProps) {
  return (
    <div className="flex min-h-[60vh] items-center justify-center py-10">
      <Card className="w-full max-w-lg border-rose-200/80 dark:border-rose-900/60">
        <CardContent className="p-8 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-50 text-rose-600 ring-1 ring-rose-200/70 dark:bg-rose-950/60 dark:text-rose-400 dark:ring-rose-900">
            <ShieldAlert className="h-7 w-7" />
          </div>

          <div className="flex items-center justify-center gap-2">
            <h1 className="text-xl font-bold text-slate-900 dark:text-white">
              Access Denied
            </h1>
            {role && <Badge variant="danger">{ROLE_LABELS[role]}</Badge>}
          </div>

          <p className="mt-2.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            {message ??
              `Your current role${role ? ` (${ROLE_LABELS[role]})` : ""} does not have permission to access ${section ?? "this section"}.`}
          </p>

          <p className="mt-2 text-xs text-slate-400">
            Contact your AlphaStock business owner if you need elevated access.
          </p>

          <div className="mt-6 flex items-center justify-center gap-3">
            <Link
              href={adminPath("/dashboard")}
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-indigo-600 px-4 text-sm font-medium text-white shadow-xs transition-colors hover:bg-indigo-700"
            >
              <ArrowLeft className="h-4 w-4" />
              Return to Dashboard
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
