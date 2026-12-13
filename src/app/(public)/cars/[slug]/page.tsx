import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AlphaCarDetailClient } from "@/components/alphacars/car-detail-client";
import { ALPHACARS_MODELS } from "@/lib/alphacars/data";
import { alphaCarsConfig } from "@/lib/alphacars/site-config";

export function generateStaticParams() {
  return ALPHACARS_MODELS.map((car) => ({ slug: car.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const car = ALPHACARS_MODELS.find((c) => c.slug === slug);
  if (!car) return { title: "Vehicle Not Found" };
  return {
    title: `${car.year} ${car.name}`,
    description: `${car.year} ${car.name} (${car.variant}) at ${alphaCarsConfig.name}, Hubli.`,
  };
}

export default async function AlphaCarDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const car = ALPHACARS_MODELS.find((c) => c.slug === slug);
  if (!car) notFound();

  return <AlphaCarDetailClient car={car} />;
}
