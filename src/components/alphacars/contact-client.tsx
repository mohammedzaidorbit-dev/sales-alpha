"use client";

import * as React from "react";
import { CheckCircle2, Clock, Mail, MapPin, MessageCircle, Phone } from "lucide-react";
import { ZodError } from "zod";
import { saveConciergeLead } from "@/lib/alphacars/leads";
import { alphaCarsConfig } from "@/lib/alphacars/site-config";

export function AlphaContactClient() {
  const [name, setName] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [subject, setSubject] = React.useState("Showroom Vehicle Enquiry");
  const [notes, setNotes] = React.useState("");
  const [trap, setTrap] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [savedId, setSavedId] = React.useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const rec = saveConciergeLead({
        kind: "contact_message",
        name,
        phone,
        email,
        subject,
        notes,
        website: trap,
      });
      setSavedId(rec.id);
      setName("");
      setPhone("");
      setEmail("");
      setNotes("");
    } catch (err) {
      if (err instanceof ZodError) {
        setError(err.issues[0]?.message ?? "Please review your inputs.");
      } else if (err instanceof Error) {
        setError(err.message);
      }
    }
  };

  return (
    <section className="bg-white py-16 text-neutral-900 sm:py-20">
      <div className="mx-auto grid max-w-[1360px] gap-12 px-5 sm:px-8 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-5">
          <h2 className="font-display text-2xl font-semibold tracking-tight text-neutral-950">
            Showroom &amp; Workshop Desk
          </h2>
          <p className="text-sm leading-relaxed text-neutral-600">
            Reach our Hubli showroom team directly by phone, WhatsApp, or visit us at Gokul Road for private vehicle viewings and diagnostic appointments.
          </p>

          <div className="space-y-4 border-t border-neutral-200 pt-6 text-sm">
            <div className="flex items-start gap-3">
              <MapPin className="mt-0.5 h-4 w-4 text-neutral-950 shrink-0" aria-hidden="true" />
              <div>
                <p className="font-semibold text-neutral-950">Address</p>
                <p className="text-neutral-600">{alphaCarsConfig.address}</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Clock className="mt-0.5 h-4 w-4 text-neutral-950 shrink-0" aria-hidden="true" />
              <div>
                <p className="font-semibold text-neutral-950">Hours</p>
                <p className="text-neutral-600">{alphaCarsConfig.openingHours}</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Phone className="mt-0.5 h-4 w-4 text-neutral-950 shrink-0" aria-hidden="true" />
              <div>
                <p className="font-semibold text-neutral-950">Telephone</p>
                <a href={alphaCarsConfig.phoneHref} className="text-neutral-700 hover:underline">
                  {alphaCarsConfig.phoneDisplay}
                </a>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Mail className="mt-0.5 h-4 w-4 text-neutral-950 shrink-0" aria-hidden="true" />
              <div>
                <p className="font-semibold text-neutral-950">Concierge Email</p>
                <p className="text-neutral-600">{alphaCarsConfig.email}</p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-3 pt-2">
            <a
              href={alphaCarsConfig.whatsappHref}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-10 items-center gap-2 rounded-full bg-[#070709] px-6 text-xs font-semibold text-white hover:bg-neutral-800"
            >
              <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
              Chat on WhatsApp
            </a>
            <a
              href={alphaCarsConfig.directionsHref}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-10 items-center rounded-full border border-neutral-950 px-6 text-xs font-semibold text-neutral-950 hover:bg-neutral-950 hover:text-white"
            >
              Open Maps Directions
            </a>
          </div>
        </div>

        <div className="lg:col-span-7">
          <div className="border border-neutral-200 bg-[#fafafa] p-6 sm:p-10 space-y-5">
            <h2 className="font-display text-2xl font-semibold tracking-tight text-neutral-950">
              Send a Concierge Message
            </h2>

            {savedId ? (
              <div className="border border-emerald-200 bg-emerald-50 p-5 text-sm space-y-3">
                <p className="flex items-center gap-2 font-semibold text-emerald-900">
                  <CheckCircle2 className="h-4 w-4 text-emerald-700" aria-hidden="true" />
                  Message Logged · Ref {savedId}
                </p>
                <p className="text-xs text-emerald-800">
                  Thank you for contacting AlphaCars Hubli. An advisor will reply shortly.
                </p>
                <button
                  type="button"
                  onClick={() => setSavedId(null)}
                  className="rounded-full bg-[#070709] px-5 py-2 text-xs font-semibold text-white cursor-pointer"
                >
                  Send Another Message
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
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-neutral-700">
                      Email (Optional)
                    </label>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="h-10 w-full border border-neutral-300 bg-white px-3 text-sm focus:border-neutral-950 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-neutral-700">
                      Enquiry Topic *
                    </label>
                    <select
                      value={subject}
                      onChange={(e) => setSubject(e.target.value)}
                      className="h-10 w-full border border-neutral-300 bg-white px-3 text-sm focus:border-neutral-950 focus:outline-none"
                    >
                      <option value="Showroom Vehicle Enquiry">Showroom Vehicle Enquiry</option>
                      <option value="Private Test Drive">Private Test Drive</option>
                      <option value="Genuine Parts Desk">Genuine Parts Desk</option>
                      <option value="Atelier Service Booking">Atelier Service Booking</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-neutral-700">
                    Message
                  </label>
                  <textarea
                    rows={4}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Tell us which model, part, or service slot you'd like us to prepare..."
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
                  className="h-11 rounded-full bg-[#070709] px-8 text-xs font-semibold tracking-wider uppercase text-white transition-colors hover:bg-neutral-800 cursor-pointer"
                >
                  Send Message
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
