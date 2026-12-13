import type { Metadata } from "next";
import { Suspense } from "react";
import { ProductDetailWorkspace } from "@/components/products/product-detail-workspace";
import { ServerRoleGate } from "@/components/auth/server-role-gate";
import { LoadingSkeleton } from "@/components/ui";

export const metadata: Metadata = {
  title: "Product Details",
};

async function ProductDetailLoader({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <ProductDetailWorkspace productId={id} />;
}

export default function ProductDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <ServerRoleGate action="view" resource="products" section="Product Details">
      <Suspense fallback={<LoadingSkeleton className="h-96 w-full rounded-2xl" />}>
        <ProductDetailLoader params={params} />
      </Suspense>
    </ServerRoleGate>
  );
}
