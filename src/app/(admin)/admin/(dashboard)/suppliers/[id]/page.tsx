import type { Metadata } from "next";
import { Suspense } from "react";
import { SupplierDetailWorkspace } from "@/components/suppliers/supplier-detail-workspace";
import { ServerRoleGate } from "@/components/auth/server-role-gate";
import { LoadingSkeleton } from "@/components/ui";

export const metadata: Metadata = {
  title: "Supplier Details",
};

async function SupplierDetailLoader({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <SupplierDetailWorkspace supplierId={id} />;
}

export default function SupplierDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <ServerRoleGate action="view" resource="suppliers" section="Supplier Details">
      <Suspense fallback={<LoadingSkeleton className="h-96 w-full rounded-2xl" />}>
        <SupplierDetailLoader params={params} />
      </Suspense>
    </ServerRoleGate>
  );
}
