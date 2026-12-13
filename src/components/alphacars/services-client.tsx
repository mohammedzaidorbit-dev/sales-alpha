"use client";

import * as React from "react";
import Image from "next/image";
import { ArrowRight, CheckCircle2 } from "lucide-react";
import { ZodError } from "zod";
import { ALPHACARS_SERVICES } from "@/lib/alphacars/data";
import { saveConciergeLead } from "@/lib/alphacars/leads";
import { formatInr } from "@/lib/alphacars/site-config";

export function AlphaServicesClient() {
  const [selectedService, setSelectedService] = React.useState(
    ALPHACARS_SERVICES[0].title
  );
  const [name, setName] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [carModel, setCarModel] = React.useState("");
  const [preferredDate, setPreferredDate] = React.useState("");
  const [notes, setNotes] = React.useState("");
  const [trap, setTrap] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [savedId, setSavedId] = React.useState<string | null>(null);

  const formRef = React.useRef<HTMLDivElement>(null);

  const activeServiceObj =
    ALPHACARS_SERVICES.find((s) => s.title === selectedService) ??
    ALPHACARS_SERVICES[0];

  const selectAndScroll = (title: string) => {
    setSelectedService(title);
    setSavedId(null);
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const rec = saveConciergeLead({
        kind: "service_booking",
        name,
        phone,
        subject: `${selectedService}${carModel ? ` · ${carModel}` : ""}`,
        preferredDate,
        notes,
        website: trap,
      });
      setSavedId(rec.id);
      setName("");
      setPhone("");
      setCarModel("");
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

  return (
    <>
      {/* Studio White Services Gallery — Photo + Frosted Glass Cards */}
      <section className="bg-white py-16 text-neutral-900 sm:py-20">
        <div className="mx-auto max-w-[1360px] px-5 sm:px-8">
          <div className="grid gap-6 md:grid-cols-2">
            {ALPHACARS_SERVICES.map((srv) => (
              <button
                key={srv.id}
                type="button"
                onClick={() => selectAndScroll(srv.title)}
                aria-label={`Select ${srv.title}`}
                className="group relative block aspect-16/10 w-full overflow-hidden rounded-2xl bg-[#101216] text-left shadow-sm cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-950"
              >
                <Image
                  src={srv.image}
                  alt={srv.title}
                  fill
                  sizes="(max-width: 768px) 100vw, 50vw"
                  className="object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-linear-to-t from-black/55 via-transparent to-transparent"
                />
                <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between gap-3 rounded-xl border border-white/25 bg-black/35 px-4 py-3 text-white backdrop-blur-md transition-colors group-hover:bg-black/50">
                  <span className="font-sans text-sm font-semibold tracking-tight sm:text-base">
                    {srv.title}
                  </span>
                  <ArrowRight
                    className="h-4 w-4 shrink-0 transition-transform duration-300 group-hover:translate-x-1"
                    aria-hidden="true"
                  />
                </div>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Platinum Booking Band */}
      <section
        ref={formRef}
        className="border-t border-neutral-200 bg-[#f4f5f7] py-16 text-neutral-900 sm:py-20"
      >
        <div className="mx-auto max-w-3xl px-5 sm:px-8">
          <div className="rounded-2xl border border-neutral-200 bg-white p-6 sm:p-10 space-y-6">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-neutral-500">
                Hubli Service Bay &middot; From {formatInr(activeServiceObj.startingPriceInr)}
              </p>
              <h2 className="mt-1 font-display text-2xl font-semibold tracking-tight text-neutral-950">
                Book an Atelier Appointment
              </h2>
              <p className="mt-1 text-xs text-neutral-600">
                {activeServiceObj.summary}
              </p>
            </div>

            {savedId ? (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-5 text-sm space-y-3">
                <p className="flex items-center gap-2 font-semibold text-emerald-900">
                  <CheckCircle2 className="h-4 w-4 text-emerald-700" aria-hidden="true" />
                  Appointment Logged · Ref {savedId}
                </p>
                <p className="text-xs text-emerald-800">
                  Our workshop advisor will confirm lift availability shortly.
                </p>
                <button
                  type="button"
                  onClick={() => setSavedId(null)}
                  className="rounded-full bg-[#070709] px-5 py-2 text-xs font-semibold text-white cursor-pointer"
                >
                  Book Another Vehicle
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

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-neutral-700">
                      Service Package *
                    </label>
                    <select
                      value={selectedService}
                      onChange={(e) => setSelectedService(e.target.value)}
                      className="h-10 w-full rounded-xl border border-neutral-300 bg-white px-3 text-sm focus:border-neutral-950 focus:outline-none"
                    >
                      {ALPHACARS_SERVICES.map((s) => (
                        <option key={s.id} value={s.title}>
                          {s.title}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-neutral-700">
                      Car Make &amp; Model
                    </label>
                    <input
                      value={carModel}
                      onChange={(e) => setCarModel(e.target.value)}
                      placeholder="e.g. 2021 BMW 320d / KA-25"
                      className="h-10 w-full rounded-xl border border-neutral-300 bg-white px-3 text-sm focus:border-neutral-950 focus:outline-none"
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
                      className="h-10 w-full rounded-xl border border-neutral-300 bg-white px-3 text-sm focus:border-neutral-950 focus:outline-none"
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
                      className="h-10 w-full rounded-xl border border-neutral-300 bg-white px-3 text-sm focus:border-neutral-950 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-neutral-700">
                      Preferred Date
                    </label>
                    <input
                      type="date"
                      value={preferredDate}
                      onChange={(e) => setPreferredDate(e.target.value)}
                      className="h-10 w-full rounded-xl border border-neutral-300 bg-white px-3 text-sm focus:border-neutral-950 focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-neutral-700">
                    Workshop Notes
                  </label>
                  <textarea
                    rows={3}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Mention warning lights, vibration, pickup preference in Hubli..."
                    className="w-full rounded-xl border border-neutral-300 bg-white p-3 text-sm focus:border-neutral-950 focus:outline-none"
                  />
                </div>

                {error && (
                  <p role="alert" className="text-xs font-medium text-rose-600">
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  className="h-11 rounded-full bg-[#070709] px-8 text-xs font-semibold tracking-wider uppercase text-white transition-colors hover:bg-neutral-800 cursor-pointer"
                >
                  Confirm Service Request
                </button>
              </form>
            )}
          </div>
        </div>
      </section>
    </>
  );
}
