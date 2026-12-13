import type { Metadata } from "next";
import Image from "next/image";
import { AlphaServicesClient } from "@/components/alphacars/services-client";
import { alphaCarsConfig } from "@/lib/alphacars/site-config";

export const metadata: Metadata = {
  title: "Atelier Services",
  description: `Scheduled synthetic maintenance, ECU diagnostics, braking care, and ceramic detailing at ${alphaCarsConfig.name} Hubli.`,
};

export default function AlphaServicesPage() {
  return (
    <>
      <section className="border-b border-neutral-200 bg-[#f4f5f7] py-12 text-neutral-950 sm:py-16">
        <div className="mx-auto grid max-w-[1360px] items-center gap-8 px-5 sm:px-8 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-7">
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-neutral-500">
              Workshop &amp; Diagnostics · Hubli
            </p>
            <h1 className="font-editorial text-4xl font-semibold tracking-tight text-neutral-950 sm:text-5xl">
              Atelier Services.
            </h1>
            <p className="max-w-xl text-sm leading-relaxed text-neutral-600 sm:text-base">
              Factory-level diagnostic telemetry, OEM spare fitment, and transparent bay scheduling built for discerning car owners across North Karnataka.
            </p>
          </div>

          <div className="relative aspect-16/9 overflow-hidden border border-neutral-200 bg-[#12141a] shadow-xs lg:col-span-5">
            <Image
              src="/images/alphacars/atelier-service.jpg"
              alt="AlphaCars diagnostic service atelier"
              fill
              priority
              sizes="(max-width: 1024px) 100vw, 40vw"
              className="object-cover"
            />
          </div>
        </div>
      </section>

      <AlphaServicesClient />
    </>
  );
}
