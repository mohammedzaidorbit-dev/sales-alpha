"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, Check, CheckCircle2, MessageCircle, Phone } from "lucide-react";
import { ZodError } from "zod";
import {
  calculateAlphaCarsEmi,
  type AlphaCarModel,
} from "@/lib/alphacars/data";
import { saveConciergeLead } from "@/lib/alphacars/leads";
import { alphaCarsConfig, formatInr } from "@/lib/alphacars/site-config";

export function AlphaCarDetailClient({ car }: { car: AlphaCarModel }) {
  const [imgIdx, setImgIdx] = React.useState(0);
  const [downPayment, setDownPayment] = React.useState(
    Math.round(car.priceInr * 0.2)
  );
  const [tenureMonths, setTenureMonths] = React.useState(60);
  const annualRate = 9.25;

  const emi = React.useMemo(
    () =>
      calculateAlphaCarsEmi(car.priceInr, downPayment, annualRate, tenureMonths),
    [car.priceInr, downPayment, tenureMonths]
  );

  // Direct concierge form
  const [name, setName] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [preferredDate, setPreferredDate] = React.useState("");
  const [notes, setNotes] = React.useState("");
  const [trap, setTrap] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [savedId, setSavedId] = React.useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const rec = saveConciergeLead({
        kind: preferredDate ? "test_drive" : "car_enquiry",
        name,
        phone,
        subject: `${car.year} ${car.name} (${car.variant})`,
        preferredDate,
        notes,
        website: trap,
      });
      setSavedId(rec.id);
      setName("");
      setPhone("");
      setPreferredDate("");
      setNotes("");
    } catch (err) {
      if (err instanceof ZodError) {
        setError(err.issues[0]?.message ?? "Check required fields.");
      } else if (err instanceof Error) {
        setError(err.message);
      }
    }
  };

  const activeImage = car.gallery[imgIdx] ?? car.image;
  const whatsappUrl = `https://wa.me/${alphaCarsConfig.whatsappNumber}?text=${encodeURIComponent(
    `Hello ${alphaCarsConfig.name} Hubli, I would like details and a viewing slot for the ${car.year} ${car.name} (${car.variant}).`
  )}`;

  return (
    <>
      {/* Top Dark Studio Section */}
      <section className="bg-[#12141a] py-10 text-white sm:py-14 border-b border-white/10">
        <div className="mx-auto max-w-[1360px] px-5 sm:px-8 space-y-8">
          <Link
            href="/cars"
            className="inline-flex items-center gap-2 text-xs font-medium tracking-wider uppercase text-neutral-400 hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Back to All Models
          </Link>

          <div className="grid gap-10 lg:grid-cols-12 lg:items-center">
            <div className="space-y-4 lg:col-span-7">
              <div className="relative aspect-16/10 w-full overflow-hidden border border-white/10 bg-[#101216]">
                <Image
                  src={activeImage}
                  alt={car.name}
                  fill
                  priority
                  sizes="(max-width: 1024px) 100vw, 60vw"
                  className="object-cover"
                />
              </div>

              <div className="flex flex-wrap gap-2.5">
                {car.gallery.map((src, i) => (
                  <button
                    key={`${src}-${i}`}
                    type="button"
                    onClick={() => setImgIdx(i)}
                    className={`relative aspect-16/10 w-24 overflow-hidden border transition-opacity cursor-pointer ${
                      i === imgIdx
                        ? "border-white opacity-100"
                        : "border-white/15 opacity-55 hover:opacity-90"
                    }`}
                  >
                    <Image src={src} alt={`${car.name} view ${i + 1}`} fill sizes="120px" className="object-cover" />
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-6 lg:col-span-5">
              <div className="space-y-2">
                <p className="text-[11px] font-medium uppercase tracking-[0.22em] text-neutral-400">
                  {car.brand} &middot; {car.condition} &middot; {car.registrationCity}
                </p>
                <h1 className="font-display text-2xl font-bold tracking-tight sm:text-4xl">
                  {car.year} {car.name}
                </h1>
                <p className="text-sm text-neutral-300">{car.variant}</p>
              </div>

              <div className="border-y border-white/15 py-5 flex items-baseline justify-between gap-4">
                <div>
                  <p className="text-[11px] uppercase tracking-wider text-neutral-400">
                    Indicative Price (Sample)
                  </p>
                  <p className="font-display text-3xl font-bold text-white">
                    {formatInr(car.priceInr)}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-[11px] uppercase tracking-wider text-neutral-400">
                    Est. EMI
                  </p>
                  <p className="text-sm font-semibold text-white">
                    {formatInr(emi.monthlyEmi)}/mo
                  </p>
                </div>
              </div>

              <p className="text-sm leading-relaxed text-neutral-300">
                {car.summary}
              </p>

              <div className="flex flex-wrap gap-3">
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex h-11 items-center gap-2 rounded-full bg-white px-6 text-xs font-semibold tracking-wider text-[#070709] hover:bg-neutral-200"
                >
                  <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                  WhatsApp Concierge
                </a>
                <a
                  href={alphaCarsConfig.phoneHref}
                  className="inline-flex h-11 items-center gap-2 rounded-full border border-white/35 px-6 text-xs font-semibold tracking-wider text-white hover:border-white hover:bg-white/10"
                >
                  <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                  {alphaCarsConfig.phoneDisplay}
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Studio White Technical Dossier, EMI & Booking */}
      <section className="bg-white py-16 text-neutral-900 sm:py-20">
        <div className="mx-auto grid max-w-[1360px] gap-12 px-5 sm:px-8 lg:grid-cols-12">
          <div className="space-y-12 lg:col-span-7">
            {/* Key Technical Data */}
            <div className="space-y-5">
              <h2 className="font-display text-2xl font-semibold tracking-tight text-neutral-950">
                Technical Specifications
              </h2>
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
                {[
                  ["Engine", car.engine],
                  ["Power", car.powerBhp],
                  ["Peak Torque", car.torqueNm],
                  ["Transmission", car.transmission],
                  ["Fuel Efficiency", car.mileage],
                  [
                    "Odometer",
                    car.kmDriven === 0
                      ? "0 km (New)"
                      : `${new Intl.NumberFormat("en-IN").format(car.kmDriven)} km`,
                  ],
                  ["Exterior", car.colour],
                  [
                    "Ownership",
                    car.ownersCount === 0 ? "Unregistered" : `${car.ownersCount} Owner`,
                  ],
                  ["Body Style", car.bodyType],
                ].map(([label, val]) => (
                  <div
                    key={label}
                    className="border border-neutral-200 bg-[#fafafa] p-4"
                  >
                    <p className="text-[11px] uppercase tracking-wider text-neutral-500">
                      {label}
                    </p>
                    <p className="mt-1 text-sm font-semibold text-neutral-950">
                      {val}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            {/* Inspection & Highlights */}
            <div className="grid gap-8 sm:grid-cols-2">
              <div className="space-y-4">
                <h3 className="font-display text-lg font-semibold text-neutral-950">
                  Key Equipment
                </h3>
                <ul className="space-y-2.5 text-sm text-neutral-700">
                  {car.highlights.map((h) => (
                    <li key={h} className="flex items-start gap-2.5">
                      <Check className="mt-0.5 h-4 w-4 text-neutral-950 shrink-0" aria-hidden="true" />
                      <span>{h}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="space-y-4">
                <h3 className="font-display text-lg font-semibold text-neutral-950">
                  Atelier Inspection (Sample)
                </h3>
                <ul className="space-y-2.5 text-sm text-neutral-700">
                  {car.inspectionChecks.map((chk) => (
                    <li key={chk} className="flex items-start gap-2.5">
                      <Check className="mt-0.5 h-4 w-4 text-emerald-700 shrink-0" aria-hidden="true" />
                      <span>{chk}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Clean EMI Estimator */}
            <div className="border border-neutral-200 bg-[#f4f5f7] p-6 sm:p-8 space-y-5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="font-display text-lg font-semibold text-neutral-950">
                  Finance &amp; EMI Estimator (Sample)
                </h3>
                <span className="text-xs text-neutral-500">
                  Indicative {annualRate}% p.a. reducing balance
                </span>
              </div>

              <div className="grid gap-5 sm:grid-cols-2">
                <div className="space-y-2">
                  <div className="flex justify-between text-xs font-semibold">
                    <span>Down Payment</span>
                    <span>{formatInr(downPayment)}</span>
                  </div>
                  <input
                    type="range"
                    min={Math.round(car.priceInr * 0.1)}
                    max={Math.round(car.priceInr * 0.75)}
                    step={25000}
                    value={downPayment}
                    onChange={(e) => setDownPayment(Number(e.target.value))}
                    aria-label="Down payment slider"
                    className="w-full accent-[#070709] cursor-pointer"
                  />
                </div>

                <div className="space-y-2">
                  <div className="flex justify-between text-xs font-semibold">
                    <span>Tenure</span>
                    <span>{tenureMonths} Months</span>
                  </div>
                  <input
                    type="range"
                    min={12}
                    max={84}
                    step={12}
                    value={tenureMonths}
                    onChange={(e) => setTenureMonths(Number(e.target.value))}
                    aria-label="Loan tenure slider"
                    className="w-full accent-[#070709] cursor-pointer"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3 border-t border-neutral-300 pt-4 text-xs sm:text-sm">
                <div>
                  <p className="text-neutral-500">Loan Amount</p>
                  <p className="font-bold text-neutral-950">{formatInr(emi.principal)}</p>
                </div>
                <div>
                  <p className="text-neutral-500">Total Interest</p>
                  <p className="font-bold text-neutral-950">{formatInr(emi.totalInterest)}</p>
                </div>
                <div>
                  <p className="text-neutral-500">Monthly EMI</p>
                  <p className="font-display text-lg font-extrabold text-neutral-950">
                    {formatInr(emi.monthlyEmi)}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Right Form: Private Enquiry / Test Drive */}
          <div className="lg:col-span-5">
            <div className="border border-neutral-200 bg-[#fafafa] p-6 sm:p-8 space-y-5 sticky top-24">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-neutral-500">
                  Showroom Desk
                </p>
                <h2 className="mt-1 font-display text-xl font-semibold tracking-tight text-neutral-950">
                  Request Private Viewing
                </h2>
              </div>

              {savedId ? (
                <div className="border border-emerald-200 bg-emerald-50 p-5 text-sm space-y-3">
                  <p className="flex items-center gap-2 font-semibold text-emerald-900">
                    <CheckCircle2 className="h-4 w-4 text-emerald-700" aria-hidden="true" />
                    Request Confirmed · Ref {savedId}
                  </p>
                  <p className="text-xs text-emerald-800">
                    Our Hubli specialist will reach out to confirm your inspection slot for {car.name}.
                  </p>
                  <button
                    type="button"
                    onClick={() => setSavedId(null)}
                    className="rounded-full bg-[#070709] px-5 py-2 text-xs font-semibold text-white cursor-pointer"
                  >
                    Send Another Request
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-4">
                  <div className="hidden" aria-hidden="true">
                    <input
                      type="text"
                      tabIndex={-1}
                      autoComplete="off"
                      value={trap}
                      onChange={(e) => setTrap(e.target.value)}
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-neutral-700">
                      Full Name *
                    </label>
                    <input
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Your name"
                      className="h-10 w-full border border-neutral-300 bg-white px-3 text-sm focus:border-neutral-950 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-neutral-700">
                      Mobile (+91) *
                    </label>
                    <input
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="98XXXXXXXX"
                      className="h-10 w-full border border-neutral-300 bg-white px-3 text-sm focus:border-neutral-950 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-neutral-700">
                      Preferred Viewing / Test Drive Date
                    </label>
                    <input
                      type="date"
                      value={preferredDate}
                      onChange={(e) => setPreferredDate(e.target.value)}
                      className="h-10 w-full border border-neutral-300 bg-white px-3 text-sm focus:border-neutral-950 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-neutral-700">
                      Notes / Trade-In Car
                    </label>
                    <textarea
                      rows={3}
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Ask about service records, exchange appraisal, or finance options..."
                      className="w-full border border-neutral-300 bg-white p-3 text-sm focus:border-neutral-950 focus:outline-none"
                    />
                  </div>

                  {error && (
                    <p role="alert" className="text-xs font-medium text-rose-600">
                      {error}
                    </p>
                  )}

                  <button
                    type="submit"
                    className="h-11 w-full rounded-full bg-[#070709] text-xs font-semibold tracking-wider uppercase text-white transition-colors hover:bg-neutral-800 cursor-pointer"
                  >
                    Submit Request
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
