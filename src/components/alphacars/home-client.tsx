"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ChevronLeft, ChevronRight, MapPin, MessageCircle, Phone } from "lucide-react";
import { ConciergeModal } from "@/components/alphacars/concierge-modal";
import {
  ALPHACARS_MODELS,
  HERO_SLIDES,
  type AlphaCarModel,
  type BodyCategory,
} from "@/lib/alphacars/data";
import { alphaCarsConfig, formatInr } from "@/lib/alphacars/site-config";
import { cn } from "@/lib/utils";

const LINEUP_TABS: Array<{ id: "All" | BodyCategory; label: string }> = [
  { id: "All", label: "All Models" },
  { id: "Sedan", label: "Sedans" },
  { id: "SUV", label: "SUVs" },
  { id: "Compact", label: "Compact & New" },
];

export function AlphaCarsHomeClient() {
  const [slideIdx, setSlideIdx] = React.useState(0);
  const [activeTab, setActiveTab] = React.useState<"All" | BodyCategory>("All");
  const [conciergeState, setConciergeState] = React.useState<{
    open: boolean;
    kind: "test_drive" | "service_booking" | "car_enquiry";
    subject: string;
    title: string;
  }>({
    open: false,
    kind: "test_drive",
    subject: "",
    title: "Private Showroom Appointment",
  });

  const activeSlide = HERO_SLIDES[slideIdx] ?? HERO_SLIDES[0];

  const visibleModels: AlphaCarModel[] = React.useMemo(() => {
    if (activeTab === "All") return ALPHACARS_MODELS.slice(0, 6);
    return ALPHACARS_MODELS.filter((m) => m.bodyType === activeTab);
  }, [activeTab]);

  const openModal = (
    kind: "test_drive" | "service_booking" | "car_enquiry",
    subject: string,
    title: string
  ) => {
    setConciergeState({ open: true, kind, subject, title });
  };

  return (
    <>
      {/* 1. Full-Bleed Architectural Studio Hero */}
      <section className="relative flex min-h-[76vh] items-end overflow-hidden bg-[#12141a] text-white sm:min-h-[82vh]">
        <Image
          key={activeSlide.id}
          src={activeSlide.image}
          alt={activeSlide.headline}
          fill
          priority
          sizes="100vw"
          className="ac-hero-zoom object-cover object-center brightness-110"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-linear-to-r from-[#0c0e14]/82 via-[#0c0e14]/30 to-transparent"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-linear-to-t from-[#0c0e14]/90 via-transparent to-transparent"
        />

        <div className="relative z-10 mx-auto w-full max-w-[1360px] px-5 pb-14 pt-28 sm:px-8 sm:pb-20">
          <div className="flex flex-col justify-between gap-8 lg:flex-row lg:items-end">
            <div className="max-w-2xl space-y-5">
              <p className="text-[11px] font-medium uppercase tracking-[0.26em] text-neutral-300">
                {activeSlide.eyebrow}
              </p>
              <h1 className="font-editorial text-4xl font-medium leading-[1.05] tracking-tight text-white sm:text-6xl lg:text-[68px]">
                {activeSlide.headline}
              </h1>
              <p className="max-w-lg text-sm leading-relaxed text-neutral-300 sm:text-base">
                {activeSlide.subtext}
              </p>
              <div className="flex flex-wrap items-center gap-3.5 pt-2">
                <Link
                  href={activeSlide.ctaHref}
                  className="inline-flex h-11 items-center justify-center rounded-full bg-white px-7 text-xs font-semibold tracking-wider text-[#070709] transition-colors hover:bg-neutral-200"
                >
                  {activeSlide.ctaLabel}
                </Link>
                <button
                  type="button"
                  onClick={() =>
                    openModal(
                      slideIdx === 1 ? "service_booking" : "test_drive",
                      slideIdx === 1 ? "Atelier Diagnostic Visit" : "Showroom Test Drive",
                      slideIdx === 1 ? "Schedule Atelier Visit" : "Book a Private Viewing"
                    )
                  }
                  className="inline-flex h-11 items-center justify-center rounded-full border border-white/40 bg-white/10 px-7 text-xs font-semibold tracking-wider text-white backdrop-blur-md transition-colors hover:border-white hover:bg-white/20 cursor-pointer"
                >
                  Book a Private Viewing
                </button>
              </div>
            </div>

            {/* Minimalist Hero Slide Controls */}
            <div className="flex items-center gap-3">
              <button
                type="button"
                aria-label="Previous spotlight"
                onClick={() =>
                  setSlideIdx((p) => (p - 1 + HERO_SLIDES.length) % HERO_SLIDES.length)
                }
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/25 bg-black/40 text-white backdrop-blur-md transition-colors hover:border-white cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>
              <span className="font-mono text-xs text-neutral-300">
                0{slideIdx + 1} / 0{HERO_SLIDES.length}
              </span>
              <button
                type="button"
                aria-label="Next spotlight"
                onClick={() => setSlideIdx((p) => (p + 1) % HERO_SLIDES.length)}
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/25 bg-black/40 text-white backdrop-blur-md transition-colors hover:border-white cursor-pointer"
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Studio White: Our Recommendations (Photo Glass Cards) */}
      <section className="bg-white py-20 text-neutral-900 sm:py-24">
        <div className="mx-auto max-w-[1360px] px-5 sm:px-8 space-y-10">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-neutral-500">
                Curated Highlights
              </p>
              <h2 className="mt-2 font-editorial text-3xl font-semibold tracking-tight text-neutral-950 sm:text-5xl">
                Our recommendations.
              </h2>
            </div>
            <Link
              href="/cars"
              className="inline-flex items-center gap-2 text-xs font-semibold tracking-wider uppercase text-neutral-900 hover:text-neutral-600"
            >
              View All Vehicles
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>

          {/* Primary 2-Column Photo + Glass Cards */}
          <div className="grid gap-5 lg:grid-cols-2">
            {[
              {
                title: "Certified Executive Saloons",
                image: "/images/alphacars/car-blue-sedan.jpg",
                href: "/cars?bodyType=Sedan",
              },
              {
                title: "Commanding Luxury SUVs",
                image: "/images/alphacars/car-silver-suv.jpg",
                href: "/cars?bodyType=SUV",
              },
            ].map((card) => (
              <Link
                key={card.title}
                href={card.href}
                className="group relative block aspect-16/10 overflow-hidden rounded-2xl bg-[#111318]"
              >
                <Image
                  src={card.image}
                  alt={card.title}
                  fill
                  sizes="(max-width: 1024px) 100vw, 50vw"
                  className="object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-linear-to-t from-black/55 via-transparent to-transparent"
                />
                <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between rounded-xl border border-white/20 bg-white/12 px-5 py-3 text-white backdrop-blur-md transition-colors group-hover:bg-white/20">
                  <span className="font-sans text-sm font-semibold tracking-tight sm:text-base">
                    {card.title}
                  </span>
                  <ArrowRight
                    className="h-4 w-4 shrink-0 transition-transform duration-300 group-hover:translate-x-1"
                    aria-hidden="true"
                  />
                </div>
              </Link>
            ))}
          </div>

          {/* Secondary 3-Column Photo + Glass Cards */}
          <div className="grid gap-5 md:grid-cols-3">
            {[
              {
                title: "Compact & Hybrid City Drives",
                image: "/images/alphacars/model-compact.jpg",
                href: "/cars?bodyType=Compact",
              },
              {
                title: "Genuine OEM Parts Counter",
                image: "/images/alphacars/parts-precision.jpg",
                href: "/parts",
              },
              {
                title: "Atelier Diagnostics & Care",
                image: "/images/alphacars/atelier-service.jpg",
                href: "/services",
              },
            ].map((card) => (
              <Link
                key={card.title}
                href={card.href}
                className="group relative block aspect-16/10 overflow-hidden rounded-2xl bg-[#111318]"
              >
                <Image
                  src={card.image}
                  alt={card.title}
                  fill
                  sizes="(max-width: 768px) 100vw, 33vw"
                  className="object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-linear-to-t from-black/55 via-transparent to-transparent"
                />
                <div className="absolute bottom-3.5 left-3.5 right-3.5 flex items-center justify-between rounded-xl border border-white/20 bg-white/12 px-4 py-2.5 text-white backdrop-blur-md transition-colors group-hover:bg-white/20">
                  <span className="font-sans text-sm font-medium tracking-tight">
                    {card.title}
                  </span>
                  <ArrowRight
                    className="h-4 w-4 shrink-0 transition-transform duration-300 group-hover:translate-x-1"
                    aria-hidden="true"
                  />
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 3. Platinum Soft Grey: Pure Photo + Frosted Glass Vehicles Showcase */}
      <section className="border-y border-neutral-200 bg-[#f4f5f7] py-20 text-neutral-900 sm:py-24">
        <div className="mx-auto max-w-[1360px] px-5 sm:px-8 space-y-10">
          <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-neutral-500">
                Hubli Showroom Fleet
              </p>
              <h2 className="mt-2 font-editorial text-3xl font-semibold tracking-tight text-neutral-950 sm:text-5xl">
                Our Vehicles.
              </h2>
            </div>

            <div
              role="tablist"
              aria-label="Filter lineup by body category"
              className="flex flex-wrap gap-6 border-b border-neutral-300"
            >
              {LINEUP_TABS.map((tab) => {
                const selected = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    onClick={() => setActiveTab(tab.id)}
                    className={cn(
                      "pb-3 text-xs font-semibold tracking-wider uppercase transition-colors cursor-pointer sm:text-sm",
                      selected
                        ? "border-b-2 border-neutral-950 text-neutral-950"
                        : "text-neutral-500 hover:text-neutral-900"
                    )}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Pure Photo Cards with Sleek Frosted-Glass Pill */}
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {visibleModels.map((car) => (
              <Link
                key={car.id}
                href={`/cars/${car.slug}`}
                aria-label={`View ${car.name}`}
                className="group relative block aspect-16/10 overflow-hidden rounded-2xl bg-[#101217] shadow-sm"
              >
                <Image
                  src={car.image}
                  alt={car.name}
                  fill
                  sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                  className="object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-linear-to-t from-black/50 via-transparent to-transparent"
                />
                <div className="absolute bottom-3.5 left-3.5 right-3.5 flex items-center justify-between rounded-xl border border-white/25 bg-black/30 px-4 py-2.5 text-white backdrop-blur-md transition-colors group-hover:bg-black/45">
                  <span className="font-sans text-sm font-semibold tracking-tight">
                    {car.name}
                  </span>
                  <ArrowRight
                    className="h-4 w-4 shrink-0 transition-transform duration-300 group-hover:translate-x-1"
                    aria-hidden="true"
                  />
                </div>
              </Link>
            ))}
          </div>

          <div className="flex justify-center pt-2">
            <Link
              href="/cars"
              className="inline-flex h-11 items-center gap-2 rounded-full border border-neutral-950 px-8 text-xs font-semibold tracking-wider uppercase text-neutral-950 transition-colors hover:bg-neutral-950 hover:text-white"
            >
              View Complete Showroom Inventory
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>

      {/* 4. Obsidian Split Feature: Service Atelier & Engineering */}
      <section className="bg-[#0e1015] py-20 text-white sm:py-24">
        <div className="mx-auto grid max-w-[1360px] items-center gap-12 px-5 sm:px-8 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-5">
            <p className="text-[11px] font-medium uppercase tracking-[0.24em] text-neutral-400">
              After-Sales &amp; Spares
            </p>
            <h2 className="font-editorial text-3xl font-medium leading-tight sm:text-5xl">
              Precision servicing built around transparency.
            </h2>
            <p className="text-sm leading-relaxed text-neutral-300 sm:text-base">
              Every service bay at AlphaCars Hubli pairs diagnostic telemetry with genuine OEM and OEM-equivalent spares tracked directly through our workshop inventory counter.
            </p>

            <ul className="space-y-3 border-t border-white/10 pt-5 text-sm text-neutral-300">
              <li className="flex justify-between border-b border-white/10 pb-2.5">
                <span>Periodic Synthetic Maintenance</span>
                <span className="font-mono text-white">From {formatInr(6500)}</span>
              </li>
              <li className="flex justify-between border-b border-white/10 pb-2.5">
                <span>ECU Diagnostics &amp; Scan</span>
                <span className="font-mono text-white">From {formatInr(1800)}</span>
              </li>
              <li className="flex justify-between border-b border-white/10 pb-2.5">
                <span>Ceramic Coating &amp; Paint Care</span>
                <span className="font-mono text-white">From {formatInr(8500)}</span>
              </li>
            </ul>

            <div className="flex flex-wrap gap-3 pt-2">
              <Link
                href="/services"
                className="inline-flex h-11 items-center rounded-full bg-white px-7 text-xs font-semibold tracking-wider text-[#070709] hover:bg-neutral-200"
              >
                Explore Services
              </Link>
              <Link
                href="/parts"
                className="inline-flex h-11 items-center rounded-full border border-white/35 px-7 text-xs font-semibold tracking-wider text-white hover:border-white hover:bg-white/10"
              >
                Genuine Parts Counter
              </Link>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:col-span-7">
            <div className="relative aspect-4/5 overflow-hidden rounded-2xl border border-white/10 bg-[#111216]">
              <Image
                src="/images/alphacars/atelier-service.jpg"
                alt="AlphaCars Hubli Atelier diagnostic service bay"
                fill
                sizes="(max-width: 1024px) 100vw, 30vw"
                className="object-cover"
              />
            </div>
            <div className="relative aspect-4/5 overflow-hidden rounded-2xl border border-white/10 bg-[#111216] sm:translate-y-8">
              <Image
                src="/images/alphacars/parts-precision.jpg"
                alt="Genuine ceramic brake rotor, oil filter and synthetic oil"
                fill
                sizes="(max-width: 1024px) 100vw, 30vw"
                className="object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* 5. White Editorial Band: Visit Showroom & Concierge */}
      <section className="bg-white py-20 text-neutral-900 sm:py-24">
        <div className="mx-auto max-w-[1360px] px-5 sm:px-8">
          <div className="grid gap-10 rounded-2xl border border-neutral-200 bg-[#fafafa] p-8 sm:p-12 lg:grid-cols-12 lg:items-center">
            <div className="space-y-4 lg:col-span-7">
              <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-neutral-500">
                Showroom Concierge · {alphaCarsConfig.location}
              </p>
              <h2 className="font-editorial text-3xl font-semibold tracking-tight text-neutral-950 sm:text-4xl">
                Experience an AlphaCars vehicle in person.
              </h2>
              <p className="max-w-xl text-sm leading-relaxed text-neutral-600 sm:text-base">
                Visit our Gokul Road enclave for private inspections, documented service records verification, or doorstep test drives within Hubli-Dharwad.
              </p>
              <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-1 text-xs font-medium text-neutral-600">
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 text-neutral-900" aria-hidden="true" />
                  {alphaCarsConfig.address}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap gap-3 lg:col-span-5 lg:justify-end">
              <a
                href={alphaCarsConfig.phoneHref}
                className="inline-flex h-11 items-center gap-2 rounded-full bg-[#070709] px-6 text-xs font-semibold tracking-wider text-white hover:bg-neutral-800"
              >
                <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                {alphaCarsConfig.phoneDisplay}
              </a>
              <a
                href={alphaCarsConfig.whatsappHref}
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-11 items-center gap-2 rounded-full border border-neutral-950 px-6 text-xs font-semibold tracking-wider text-neutral-950 hover:bg-neutral-950 hover:text-white"
              >
                <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                WhatsApp
              </a>
              <Link
                href="/contact"
                className="inline-flex h-11 items-center rounded-full border border-neutral-300 px-6 text-xs font-semibold tracking-wider text-neutral-700 hover:border-neutral-950 hover:text-neutral-950"
              >
                Send Message
              </Link>
            </div>
          </div>
        </div>
      </section>

      <ConciergeModal
        open={conciergeState.open}
        onClose={() => setConciergeState((s) => ({ ...s, open: false }))}
        kind={conciergeState.kind}
        defaultSubject={conciergeState.subject}
        title={conciergeState.title}
      />
    </>
  );
}
