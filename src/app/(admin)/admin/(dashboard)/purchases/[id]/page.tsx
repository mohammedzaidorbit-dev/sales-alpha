import type { Metadata } from "next";
import { Suspense } from "react";
import { PurchaseDetailWorkspace } from "@/components/purchases/purchase-detail-workspace";
import { ServerRoleGate } from "@/components/auth/server-role-gate";
import { LoadingSkeleton } from "@/components/ui";

export const metadata: Metadata = {
  title: "Purchase Details",
};

async function PurchaseDetailLoader({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <PurchaseDetailWorkspace purchaseId={id} />;
}

export default function PurchaseDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <ServerRoleGate action="view" resource="purchases" section="Purchase Details">
      <Suspense fallback={<LoadingSkeleton className="h-96 w-full rounded-2xl" />}>
        <PurchaseDetailLoader params={params} />
      </Suspense>
    </ServerRoleGate>
  );
}
