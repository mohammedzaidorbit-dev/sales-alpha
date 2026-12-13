import * as React from "react";
import type { Metadata } from "next";
import Image from "next/image";
import { AlphaCarsCatalogClient } from "@/components/alphacars/cars-catalog-client";
import { alphaCarsConfig } from "@/lib/alphacars/site-config";

export const metadata: Metadata = {
  title: "Showroom Models",
  description: `Explore curated new and certified luxury sedans, SUVs, and compact models at ${alphaCarsConfig.name} in Hubli, Karnataka.`,
};

export default function AlphaCarsListPage() {
  return (
    <>
      <section className="border-b border-neutral-200 bg-[#f4f5f7] py-12 text-neutral-950 sm:py-16">
        <div className="mx-auto grid max-w-[1360px] items-center gap-8 px-5 sm:px-8 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-7">
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-neutral-500">
              Hubli Showroom · Sample Fleet
            </p>
            <h1 className="font-editorial text-4xl font-semibold tracking-tight text-neutral-950 sm:text-5xl">
              Our Models.
            </h1>
            <p className="max-w-xl text-sm leading-relaxed text-neutral-600 sm:text-base">
              Every vehicle in the AlphaCars showroom undergoes a structured 20-point inspection, service-history review, and clean RTO documentation audit.
            </p>
          </div>

          <div className="relative aspect-16/9 overflow-hidden border border-neutral-200 bg-[#12141a] shadow-xs lg:col-span-5">
            <Image
              src="/images/alphacars/model-sedan.jpg"
              alt="AlphaCars executive saloon showcase"
              fill
              priority
              sizes="(max-width: 1024px) 100vw, 40vw"
              className="object-cover"
            />
          </div>
        </div>
      </section>

      <React.Suspense
        fallback={
          <div className="bg-white py-20 text-center text-sm text-neutral-500">
            Loading showroom vehicles...
          </div>
        }
      >
        <AlphaCarsCatalogClient />
      </React.Suspense>
    </>
  );
}
