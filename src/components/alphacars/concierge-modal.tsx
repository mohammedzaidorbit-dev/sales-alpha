"use client";

import * as React from "react";
import { CheckCircle2, X } from "lucide-react";
import { ZodError } from "zod";
import {
  saveConciergeLead,
  type ConciergeLeadKind,
} from "@/lib/alphacars/leads";
import { alphaCarsConfig } from "@/lib/alphacars/site-config";

export function ConciergeModal({
  open,
  onClose,
  kind = "test_drive",
  defaultSubject = "",
  title = "Private Concierge Request",
  subtitle = "Our Hubli advisor team responds during showroom hours.",
}: {
  open: boolean;
  onClose: () => void;
  kind?: ConciergeLeadKind;
  defaultSubject?: string;
  title?: string;
  subtitle?: string;
}) {
  const [name, setName] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [subject, setSubject] = React.useState(defaultSubject);
  const [preferredDate, setPreferredDate] = React.useState("");
  const [preferredTime, setPreferredTime] = React.useState("11:00 AM – 1:00 PM");
  const [notes, setNotes] = React.useState("");
  const [trap, setTrap] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [savedId, setSavedId] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const rec = saveConciergeLead({
        kind,
        name,
        phone,
        subject: subject || defaultSubject || "Showroom Consultation",
        preferredDate,
        preferredTime,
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
        setError(err.issues[0]?.message ?? "Please review the entered fields.");
      } else if (err instanceof Error) {
        setError(err.message);
      } else {
        setError("Unable to save request.");
      }
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="ac-concierge-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
    >
      <div
        aria-hidden="true"
        onClick={onClose}
        className="fixed inset-0 bg-black/75 backdrop-blur-xs"
      />
      <div className="relative z-10 w-full max-w-lg border border-white/15 bg-[#0b0c10] p-6 text-white shadow-2xl sm:p-8">
        <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-4">
          <div>
            <h2 id="ac-concierge-title" className="font-display text-xl font-semibold">
              {title}
            </h2>
            <p className="mt-1 text-xs text-neutral-400">{subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/15 text-neutral-300 hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {savedId ? (
          <div className="mt-6 space-y-4">
            <div className="border border-emerald-500/35 bg-emerald-500/10 p-4 text-sm">
              <p className="flex items-center gap-2 font-semibold text-emerald-300">
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                Request Confirmed · Ref {savedId}
              </p>
              <p className="mt-1.5 text-xs text-neutral-300">
                Our Gokul Road showroom desk has saved your request. Call {alphaCarsConfig.phoneDisplay} for immediate assistance.
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-full rounded-full bg-white py-2.5 text-xs font-semibold tracking-wide text-[#070709] hover:bg-neutral-200 cursor-pointer"
            >
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div className="hidden" aria-hidden="true">
              <input
                type="text"
                tabIndex={-1}
                autoComplete="off"
                value={trap}
                onChange={(e) => setTrap(e.target.value)}
              />
            </div>

            <div className="grid gap-3.5 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-[11px] font-medium uppercase tracking-wider text-neutral-400">
                  Full Name *
                </label>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Your name"
                  className="w-full border border-white/15 bg-black/50 px-3.5 py-2.5 text-sm text-white placeholder:text-neutral-600 focus:border-white focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-[11px] font-medium uppercase tracking-wider text-neutral-400">
                  Mobile (+91) *
                </label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="98XXXXXXXX"
                  className="w-full border border-white/15 bg-black/50 px-3.5 py-2.5 text-sm text-white placeholder:text-neutral-600 focus:border-white focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-[11px] font-medium uppercase tracking-wider text-neutral-400">
                Model / Service / Enquiry *
              </label>
              <input
                required
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="e.g. BMW 3 Series 320d or Periodic Service"
                className="w-full border border-white/15 bg-black/50 px-3.5 py-2.5 text-sm text-white placeholder:text-neutral-600 focus:border-white focus:outline-none"
              />
            </div>

            {(kind === "test_drive" || kind === "service_booking") && (
              <div className="grid gap-3.5 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-[11px] font-medium uppercase tracking-wider text-neutral-400">
                    Preferred Date
                  </label>
                  <input
                    type="date"
                    value={preferredDate}
                    onChange={(e) => setPreferredDate(e.target.value)}
                    className="w-full border border-white/15 bg-black/50 px-3.5 py-2.5 text-sm text-white focus:border-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-[11px] font-medium uppercase tracking-wider text-neutral-400">
                    Preferred Slot
                  </label>
                  <select
                    value={preferredTime}
                    onChange={(e) => setPreferredTime(e.target.value)}
                    className="w-full border border-white/15 bg-black/50 px-3.5 py-2.5 text-sm text-white focus:border-white focus:outline-none"
                  >
                    <option value="10:00 AM – 12:00 PM">10:00 AM – 12:00 PM</option>
                    <option value="11:00 AM – 1:00 PM">11:00 AM – 1:00 PM</option>
                    <option value="2:30 PM – 4:30 PM">2:30 PM – 4:30 PM</option>
                    <option value="4:30 PM – 6:30 PM">4:30 PM – 6:30 PM</option>
                  </select>
                </div>
              </div>
            )}

            <div>
              <label className="mb-1.5 block text-[11px] font-medium uppercase tracking-wider text-neutral-400">
                Notes
              </label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Share preferred trim, registration city, or callback window..."
                className="w-full border border-white/15 bg-black/50 px-3.5 py-2.5 text-sm text-white placeholder:text-neutral-600 focus:border-white focus:outline-none"
              />
            </div>

            {error && (
              <p role="alert" className="text-xs font-medium text-rose-400">
                {error}
              </p>
            )}

            <button
              type="submit"
              className="w-full rounded-full bg-white py-3 text-xs font-semibold tracking-wider text-[#070709] transition-colors hover:bg-neutral-200 cursor-pointer"
            >
              Submit Concierge Request
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
