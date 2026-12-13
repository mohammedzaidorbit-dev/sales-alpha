"use client";

import Link from "next/link";
import { ChevronUp, Lock } from "lucide-react";
import { AlphaCarsLogo } from "@/components/alphacars/logo";
import { alphaCarsConfig } from "@/lib/alphacars/site-config";

export function AlphaCarsFooter() {
  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <footer className="bg-[#070709] text-neutral-300 border-t border-white/10">
      {/* Classic Editorial Up Strip */}
      <div className="border-b border-white/10">
        <div className="mx-auto flex max-w-[1360px] justify-center px-5 py-4 sm:px-8">
          <button
            type="button"
            onClick={scrollToTop}
            className="inline-flex flex-col items-center gap-1 text-xs font-medium tracking-widest uppercase text-neutral-400 transition-colors hover:text-white cursor-pointer"
          >
            <ChevronUp className="h-4 w-4" aria-hidden="true" />
            <span>Up</span>
          </button>
        </div>
      </div>

      {/* Main Directory Grid */}
      <div className="mx-auto grid max-w-[1360px] gap-10 px-5 py-14 sm:grid-cols-2 sm:px-8 lg:grid-cols-4">
        <div className="space-y-4">
          <AlphaCarsLogo className="text-white" />
          <p className="text-xs leading-relaxed text-neutral-400">
            {alphaCarsConfig.tagline} Inspected new and certified pre-owned automobiles, genuine OEM parts, and atelier servicing in {alphaCarsConfig.location}.
          </p>
        </div>

        <div>
          <h2 className="mb-4 text-xs font-semibold uppercase tracking-[0.18em] text-white">
            Buy &amp; Explore
          </h2>
          <ul className="space-y-2.5 text-sm">
            <li>
              <Link href="/cars" className="hover:text-white transition-colors">
                All Showroom Models
              </Link>
            </li>
            <li>
              <Link href="/cars?bodyType=Sedan" className="hover:text-white transition-colors">
                Executive Sedans
              </Link>
            </li>
            <li>
              <Link href="/cars?bodyType=SUV" className="hover:text-white transition-colors">
                Luxury SUVs
              </Link>
            </li>
            <li>
              <Link href="/parts" className="hover:text-white transition-colors">
                Genuine OEM Parts
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <h2 className="mb-4 text-xs font-semibold uppercase tracking-[0.18em] text-white">
            Atelier &amp; Brand
          </h2>
          <ul className="space-y-2.5 text-sm">
            <li>
              <Link href="/services" className="hover:text-white transition-colors">
                Workshop &amp; Diagnostics
              </Link>
            </li>
            <li>
              <Link href="/about" className="hover:text-white transition-colors">
                Our Hubli Showroom
              </Link>
            </li>
            <li>
              <Link href="/contact" className="hover:text-white transition-colors">
                Book Test Drive / Contact
              </Link>
            </li>
            <li>
              <Link
                href={alphaCarsConfig.adminLoginHref}
                className="inline-flex items-center gap-1.5 text-white hover:underline"
              >
                <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                {alphaCarsConfig.adminLabel} (AlphaStock)
              </Link>
            </li>
          </ul>
        </div>

        <div className="space-y-3 text-sm">
          <h2 className="mb-4 text-xs font-semibold uppercase tracking-[0.18em] text-white">
            Showroom Location
          </h2>
          <p className="text-xs leading-relaxed text-neutral-400">
            {alphaCarsConfig.address}
          </p>
          <p className="text-xs text-neutral-400">
            {alphaCarsConfig.openingHours}
          </p>
          <div className="flex flex-wrap gap-3 pt-1 text-xs font-medium">
            <a href={alphaCarsConfig.phoneHref} className="text-white hover:underline">
              {alphaCarsConfig.phoneDisplay}
            </a>
            <span className="text-neutral-600">&bull;</span>
            <a
              href={alphaCarsConfig.whatsappHref}
              target="_blank"
              rel="noreferrer"
              className="text-white hover:underline"
            >
              WhatsApp Concierge
            </a>
          </div>
        </div>
      </div>

      {/* Bottom Legal Bar */}
      <div className="border-t border-white/10">
        <div className="mx-auto flex max-w-[1360px] flex-col gap-2 px-5 py-6 text-xs text-neutral-500 sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <p>
            &copy; 2026 {alphaCarsConfig.name}. Hubli, Karnataka. Demo sample listings and indicative estimates only.
          </p>
          <p>
            Powered internally by AlphaStock Inventory &amp; Billing
          </p>
        </div>
      </div>
    </footer>
  );
}
