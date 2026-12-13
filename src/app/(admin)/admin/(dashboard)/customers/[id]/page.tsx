import type { Metadata } from "next";
import { Suspense } from "react";
import { CustomerDetailWorkspace } from "@/components/customers/customer-detail-workspace";
import { ServerRoleGate } from "@/components/auth/server-role-gate";
import { LoadingSkeleton } from "@/components/ui";

export const metadata: Metadata = {
  title: "Customer Details",
};

async function CustomerDetailLoader({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <CustomerDetailWorkspace customerId={id} />;
}

export default function CustomerDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <ServerRoleGate action="view" resource="customers" section="Customer Details">
      <Suspense fallback={<LoadingSkeleton className="h-96 w-full rounded-2xl" />}>
        <CustomerDetailLoader params={params} />
      </Suspense>
    </ServerRoleGate>
  );
}
