"use client";

import * as React from "react";
import Image from "next/image";
import { ArrowRight, CheckCircle2, MessageCircle, Search, X } from "lucide-react";
import { ZodError } from "zod";
import {
  ALPHACARS_PARTS,
  type AlphaPartCatalogItem,
} from "@/lib/alphacars/data";
import { saveConciergeLead } from "@/lib/alphacars/leads";
import { alphaCarsConfig, formatInr } from "@/lib/alphacars/site-config";
import { cn } from "@/lib/utils";

const CATEGORIES: Array<"All" | AlphaPartCatalogItem["category"]> = [
  "All",
  "Engine Oil",
  "Filters",
  "Brakes",
  "Batteries & Lighting",
  "Suspension",
];

function PartDetailModal({
  part,
  onClose,
}: {
  part: AlphaPartCatalogItem | null;
  onClose: () => void;
}) {
  const [name, setName] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [notes, setNotes] = React.useState("");
  const [trap, setTrap] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [savedId, setSavedId] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!part) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [part, onClose]);

  if (!part) return null;

  const waHref = `https://wa.me/${alphaCarsConfig.whatsappNumber}?text=${encodeURIComponent(
    `Hello ${alphaCarsConfig.name} Hubli, please confirm stock and counter fitment for ${part.name} (Part #${part.partNumber}).`
  )}`;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const rec = saveConciergeLead({
        kind: "parts_enquiry",
        name,
        phone,
        subject: `${part.name} (${part.partNumber})`,
        notes,
        website: trap,
      });
      setSavedId(rec.id);
      setName("");
      setPhone("");
      setNotes("");
    } catch (err) {
      if (err instanceof ZodError) {
        setError(err.issues[0]?.message ?? "Please check your details.");
      } else if (err instanceof Error) {
        setError(err.message);
      }
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="ac-part-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
    >
      <div
        aria-hidden="true"
        onClick={onClose}
        className="fixed inset-0 bg-black/75 backdrop-blur-xs"
      />
      <div className="relative z-10 max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-white/15 bg-[#0e1015] p-6 text-white shadow-2xl sm:p-7">
        <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-4">
          <div>
            <p className="font-mono text-xs text-neutral-400">
              {part.brand} &middot; {part.partNumber} &middot; {part.stockStatus}
            </p>
            <h2
              id="ac-part-modal-title"
              className="mt-1 font-display text-lg font-semibold tracking-tight sm:text-xl"
            >
              {part.name}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close part details"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/15 text-neutral-300 hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-5 space-y-5">
          <div className="grid gap-4 sm:grid-cols-2 sm:items-center">
            <div className="relative aspect-4/3 overflow-hidden rounded-xl border border-white/10 bg-[#080a0e]">
              <Image
                src={part.image}
                alt={part.name}
                fill
                sizes="260px"
                className="object-cover"
              />
            </div>

            <div className="space-y-2.5 text-xs">
              <p className="text-neutral-300 leading-relaxed">{part.summary}</p>
              <p className="text-neutral-400">
                <strong className="text-white">Fits:</strong>{" "}
                {part.compatibleModels.join(", ")}
              </p>
              <p className="text-neutral-400">
                <strong className="text-white">Warranty:</strong> {part.warranty}
              </p>
              <div className="pt-1 flex items-baseline justify-between border-t border-white/10">
                <span className="font-display text-xl font-bold text-white">
                  {formatInr(part.priceInr)}
                </span>
                <span className="text-neutral-400">{part.condition}</span>
              </div>
            </div>
          </div>

          <a
            href={waHref}
            target="_blank"
            rel="noreferrer"
            className="flex h-10 w-full items-center justify-center gap-2 rounded-full border border-white/25 text-xs font-semibold text-white transition-colors hover:border-white hover:bg-white/10"
          >
            <MessageCircle className="h-4 w-4" aria-hidden="true" />
            Verify Fitment on WhatsApp
          </a>

          {savedId ? (
            <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 p-4 text-xs text-emerald-200 space-y-2">
              <p className="flex items-center gap-2 font-semibold text-emerald-300">
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                Enquiry Logged · Ref {savedId}
              </p>
              <p>Our Gokul Road counter team will confirm availability shortly.</p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-3 border-t border-white/10 pt-4">
              <div className="hidden" aria-hidden="true">
                <input
                  type="text"
                  tabIndex={-1}
                  autoComplete="off"
                  value={trap}
                  onChange={(e) => setTrap(e.target.value)}
                />
              </div>

              <p className="text-xs font-semibold uppercase tracking-wider text-neutral-400">
                Request Counter Pickup / Quote
              </p>

              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Your name *"
                  className="h-10 rounded-xl border border-white/15 bg-black/40 px-3 text-sm text-white placeholder:text-neutral-500 focus:border-white focus:outline-none"
                />
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="Mobile (+91) *"
                  className="h-10 rounded-xl border border-white/15 bg-black/40 px-3 text-sm text-white placeholder:text-neutral-500 focus:border-white focus:outline-none"
                />
              </div>

              <input
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Car model / Reg no. (e.g. KA-25-MA-1001)"
                className="h-10 w-full rounded-xl border border-white/15 bg-black/40 px-3 text-sm text-white placeholder:text-neutral-500 focus:border-white focus:outline-none"
              />

              {error && (
                <p role="alert" className="text-xs font-medium text-rose-400">
                  {error}
                </p>
              )}

              <button
                type="submit"
                className="h-10 w-full rounded-full bg-white text-xs font-semibold tracking-wider text-[#070709] hover:bg-neutral-200 cursor-pointer"
              >
                Send Counter Request
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

export function AlphaPartsCatalogClient() {
  const [category, setCategory] = React.useState<
    "All" | AlphaPartCatalogItem["category"]
  >("All");
  const [q, setQ] = React.useState("");
  const [selectedPart, setSelectedPart] =
    React.useState<AlphaPartCatalogItem | null>(null);

  const items = React.useMemo(() => {
    const query = q.trim().toLowerCase();
    return ALPHACARS_PARTS.filter((part) => {
      if (category !== "All" && part.category !== category) return false;
      if (query) {
        const hay = `${part.name} ${part.partNumber} ${part.brand} ${part.compatibleModels.join(" ")}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    });
  }, [category, q]);

  return (
    <div className="bg-white py-14 text-neutral-900 sm:py-20">
      <div className="mx-auto max-w-[1360px] px-5 sm:px-8 space-y-10">
        {/* Category Tabs + Search */}
        <div className="flex flex-col gap-5 border-b border-neutral-200 pb-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="flex flex-wrap gap-5" role="tablist" aria-label="Parts Categories">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                role="tab"
                aria-selected={category === cat}
                onClick={() => setCategory(cat)}
                className={cn(
                  "pb-2 text-xs font-semibold uppercase tracking-wider transition-colors cursor-pointer sm:text-sm",
                  category === cat
                    ? "border-b-2 border-neutral-950 text-neutral-950"
                    : "text-neutral-500 hover:text-neutral-950"
                )}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="relative w-full lg:w-80">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search part #, brand, or car model..."
              aria-label="Search parts catalog"
              className="h-10 w-full rounded-xl border border-neutral-300 bg-[#fafafa] pl-10 pr-3 text-sm text-neutral-900 placeholder:text-neutral-400 focus:border-neutral-950 focus:outline-none"
            />
          </div>
        </div>

        {/* Pure Photo + Frosted Glass Cards Grid */}
        {items.length === 0 ? (
          <div className="rounded-2xl border border-neutral-200 bg-[#fafafa] p-12 text-center space-y-3">
            <p className="font-display text-xl font-semibold text-neutral-950">
              No parts matched your search.
            </p>
            <p className="text-sm text-neutral-600">
              Share your chassis/VIN with our Hubli counter to source special-order components.
            </p>
          </div>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {items.map((part) => (
              <button
                key={part.id}
                type="button"
                onClick={() => setSelectedPart(part)}
                aria-label={`View ${part.name}`}
                className="group relative block aspect-4/3 w-full overflow-hidden rounded-2xl bg-[#0e1015] text-left shadow-sm cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-950"
              >
                <Image
                  src={part.image}
                  alt={part.name}
                  fill
                  sizes="(max-width: 768px) 100vw, 25vw"
                  className="object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-linear-to-t from-black/55 via-transparent to-transparent"
                />
                <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between gap-2 rounded-xl border border-white/20 bg-black/35 px-3.5 py-2.5 text-white backdrop-blur-md transition-colors group-hover:bg-black/50">
                  <span className="truncate font-sans text-xs font-semibold tracking-tight sm:text-sm">
                    {part.name}
                  </span>
                  <ArrowRight
                    className="h-4 w-4 shrink-0 transition-transform duration-300 group-hover:translate-x-1"
                    aria-hidden="true"
                  />
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      <PartDetailModal
        key={selectedPart?.id ?? "closed"}
        part={selectedPart}
        onClose={() => setSelectedPart(null)}
      />
    </div>
  );
}
