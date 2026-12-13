import type { Metadata } from "next";
import { AlphaContactClient } from "@/components/alphacars/contact-client";
import { alphaCarsConfig } from "@/lib/alphacars/site-config";

export const metadata: Metadata = {
  title: "Contact & Showroom",
  description: `Visit ${alphaCarsConfig.name} on Gokul Road, Hubli or contact our showroom & parts concierge.`,
};

export default function AlphaContactPage() {
  return (
    <>
      <section className="border-b border-neutral-200 bg-[#f4f5f7] py-12 text-neutral-950 sm:py-16">
        <div className="mx-auto max-w-[1360px] px-5 sm:px-8 space-y-3">
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-neutral-500">
            Showroom Concierge · Hubli
          </p>
          <h1 className="font-editorial text-4xl font-semibold tracking-tight text-neutral-950 sm:text-5xl">
            Contact AlphaCars.
          </h1>
          <p className="max-w-xl text-sm leading-relaxed text-neutral-600 sm:text-base">
            Arrange a private vehicle inspection, verify genuine spare availability, or book a workshop bay at our Gokul Road facility.
          </p>
        </div>
      </section>

      <AlphaContactClient />
    </>
  );
}
