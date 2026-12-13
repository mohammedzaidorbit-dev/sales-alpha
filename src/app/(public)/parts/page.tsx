import type { Metadata } from "next";
import Image from "next/image";
import { AlphaPartsCatalogClient } from "@/components/alphacars/parts-catalog-client";
import { alphaCarsConfig } from "@/lib/alphacars/site-config";

export const metadata: Metadata = {
  title: "Genuine Parts & Care",
  description: `OEM and OEM-equivalent engine oils, filters, brakes, batteries, and suspension components stocked at ${alphaCarsConfig.name}, Hubli.`,
};

export default function AlphaPartsPage() {
  return (
    <>
      <section className="border-b border-neutral-200 bg-[#f4f5f7] py-12 text-neutral-950 sm:py-16">
        <div className="mx-auto grid max-w-[1360px] items-center gap-8 px-5 sm:px-8 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-7">
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-neutral-500">
              Hubli Parts Desk · Sample Inventory
            </p>
            <h1 className="font-editorial text-4xl font-semibold tracking-tight text-neutral-950 sm:text-5xl">
              Genuine Parts &amp; Engineering.
            </h1>
            <p className="max-w-xl text-sm leading-relaxed text-neutral-600 sm:text-base">
              Factory-grade lubricants, ceramic braking sets, DIN batteries, and filtration elements verified by chassis number before counter dispatch.
            </p>
          </div>

          <div className="relative aspect-16/9 overflow-hidden border border-neutral-200 bg-[#12141a] shadow-xs lg:col-span-5">
            <Image
              src="/images/alphacars/parts-precision.jpg"
              alt="Genuine automotive brake rotor, caliper, filter and oil"
              fill
              priority
              sizes="(max-width: 1024px) 100vw, 40vw"
              className="object-cover"
            />
          </div>
        </div>
      </section>

      <AlphaPartsCatalogClient />
    </>
  );
}
