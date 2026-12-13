import type { Metadata } from "next";
import { Suspense } from "react";
import { SaleDetailWorkspace } from "@/components/sales/sale-detail-workspace";
import { ServerRoleGate } from "@/components/auth/server-role-gate";
import { LoadingSkeleton } from "@/components/ui";

export const metadata: Metadata = {
  title: "Sale Details",
};

async function SaleDetailLoader({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <SaleDetailWorkspace saleId={id} />;
}

export default function SaleDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <ServerRoleGate action="view" resource="sales" section="Sale Details">
      <Suspense fallback={<LoadingSkeleton className="h-96 w-full rounded-2xl" />}>
        <SaleDetailLoader params={params} />
      </Suspense>
    </ServerRoleGate>
  );
}
