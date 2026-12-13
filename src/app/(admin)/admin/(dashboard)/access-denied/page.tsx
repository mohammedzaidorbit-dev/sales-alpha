import type { Metadata } from "next";
import { Suspense } from "react";
import { requireAuthenticatedWorkspace } from "@/lib/auth/server-guard";
import { AccessDenied } from "@/components/auth/access-denied";
import { SkeletonCard } from "@/components/ui";

export const metadata: Metadata = {
  title: "Access Denied",
};

async function AccessDeniedContent() {
  const session = await requireAuthenticatedWorkspace();
  return <AccessDenied role={session.role} />;
}

export default function AccessDeniedPage() {
  return (
    <Suspense fallback={<SkeletonCard />}>
      <AccessDeniedContent />
    </Suspense>
  );
}
