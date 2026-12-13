import { Suspense } from "react";
import { redirect } from "next/navigation";
import { adminPath } from "@/lib/constants";
import { getCurrentUserWithProfile } from "@/lib/supabase/server";
import { LoadingSkeleton } from "@/components/ui";

async function AdminEntryRedirect() {
  const ctx = await getCurrentUserWithProfile();
  if (!ctx.user) {
    return redirect(adminPath("/login"));
  }
  if (!ctx.profile?.business_id || !ctx.business) {
    return redirect(adminPath("/onboarding"));
  }
  return redirect(adminPath("/dashboard"));
}

export default function AdminRootPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center p-6">
          <LoadingSkeleton className="h-32 w-64 rounded-2xl" />
        </div>
      }
    >
      <AdminEntryRedirect />
    </Suspense>
  );
}

