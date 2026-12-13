import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { alphaCarsConfig } from "@/lib/alphacars/site-config";

export const metadata: Metadata = {
  title: "About AlphaCars",
  description: `Architectural showroom, OEM workshop parts discipline, and clear ownership philosophy at ${alphaCarsConfig.name}, Hubli.`,
};

export default function AlphaAboutPage() {
  return (
    <>
      <section className="border-b border-neutral-200 bg-[#f4f5f7] py-14 text-neutral-950 sm:py-20">
        <div className="mx-auto grid max-w-[1360px] items-center gap-10 px-5 sm:px-8 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-6">
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-neutral-500">
              Our Philosophy · Hubli, Karnataka
            </p>
            <h1 className="font-editorial text-4xl font-semibold leading-tight tracking-tight text-neutral-950 sm:text-5xl">
              Showroom elegance backed by workshop discipline.
            </h1>
            <p className="text-sm leading-relaxed text-neutral-600 sm:text-base">
              AlphaCars brings together inspected pre-owned and new vehicles, genuine OEM parts warehousing, and precision diagnostic care under one roof on Gokul Road, Hubli.
            </p>
          </div>

          <div className="relative aspect-16/10 overflow-hidden border border-neutral-200 bg-[#12141a] shadow-xs lg:col-span-6">
            <Image
              src="/images/alphacars/hero-flagship.jpg"
              alt="AlphaCars Hubli showroom studio"
              fill
              priority
              sizes="(max-width: 1024px) 100vw, 50vw"
              className="object-cover"
            />
          </div>
        </div>
      </section>

      <section className="bg-white py-16 text-neutral-900 sm:py-20">
        <div className="mx-auto max-w-[1360px] px-5 sm:px-8 space-y-12">
          <div className="grid gap-8 md:grid-cols-3">
            {[
              {
                num: "01",
                title: "Verified Provenance",
                desc: "Every car presented at AlphaCars passes mechanical, chassis-weld, OBD-II electronic, and title documentation audits prior to floor display.",
              },
              {
                num: "02",
                title: "Genuine Spares Spine",
                desc: "Our workshop operates directly alongside an organised parts counter powered internally by AlphaStock GST billing and lot tracking.",
              },
              {
                num: "03",
                title: "Calm Ownership",
                desc: "No pressure scripts—clear breakup sheets, straightforward test drives in Hubli-Dharwad, and transparent post-sale servicing.",
              },
            ].map((pillar) => (
              <div
                key={pillar.num}
                className="border border-neutral-200 bg-[#fafafa] p-8 space-y-3"
              >
                <span className="font-mono text-xs font-semibold text-neutral-400">
                  {pillar.num}
                </span>
                <h2 className="font-display text-xl font-semibold tracking-tight text-neutral-950">
                  {pillar.title}
                </h2>
                <p className="text-sm leading-relaxed text-neutral-600">
                  {pillar.desc}
                </p>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-6 border-t border-neutral-200 pt-10">
            <div>
              <h2 className="font-display text-2xl font-semibold tracking-tight text-neutral-950">
                Visit Gokul Road Auto Enclave
              </h2>
              <p className="mt-1 text-sm text-neutral-600">
                {alphaCarsConfig.address} &middot; {alphaCarsConfig.openingHours}
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link
                href="/cars"
                className="inline-flex h-11 items-center gap-2 rounded-full bg-[#070709] px-7 text-xs font-semibold tracking-wider text-white hover:bg-neutral-800"
              >
                Explore Models
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
              <Link
                href="/contact"
                className="inline-flex h-11 items-center rounded-full border border-neutral-950 px-7 text-xs font-semibold tracking-wider text-neutral-950 hover:bg-neutral-950 hover:text-white"
              >
                Contact Concierge
              </Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
